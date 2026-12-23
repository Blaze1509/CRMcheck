"""Read-only CRM answers and explicit, single-use escalation confirmations."""
import json
import re
import secrets
from urllib import error, request

from assistant import Assistant
from groq_client import NoRedirect, Unavailable
from knowledge import Article, search


class BridgeError(Exception):
    def __init__(self, status):
        self.status = status


def post(url, secret, data, timeout=10):
    req = request.Request(url, method='POST', data=json.dumps(data).encode(),
                          headers={'Authorization': 'Bearer ' + secret, 'Content-Type': 'application/json'})
    try:
        with request.build_opener(NoRedirect).open(req, timeout=timeout) as response:
            return json.loads(response.read(65536))
    except error.HTTPError as exc:
        with exc:
            raise BridgeError(exc.code) from None
    except (OSError, ValueError):
        raise BridgeError(0) from None


FIELDS = {
    'status': 'Status', 'category': 'Category', 'assignedTo': 'Assigned to', 'assignedBy': 'Assigned by',
    'customerName': 'Customer name', 'phone': 'Customer phone', 'address': 'Address',
    'problem': 'Reported problem', 'engineerRemark': 'Engineer instructions',
}
HELP = {
    'visit': ('Mark a call visited', 'In CallFlow, open the call on your dashboard, choose Mark Visited and enter a visit remark before saving.'),
    'complete': ('Complete a call', 'In CallFlow, open the call on your dashboard and use the completion action when the work is finished.'),
    'assigned': ('Find assigned calls', 'Open the CallFlow dashboard and choose the assigned work tab, or message “my calls” here.'),
}
HELP_WORDS = set(re.findall(r'[a-z]+', ' '.join(title + ' ' + body for title, body in HELP.values()).lower()))
CALL_NUMBER = re.compile(r'\bcall\s*#?\s*(\d{1,10})\b|#(\d{1,10})\b', re.I)
WORK = re.compile(r'\b(callflow|calls?|dashboard|assign(?:ed|ment)?|visited|crm|escalat\w*|urgency)\b', re.I)
ISSUE = re.compile(r'\b(urgent|unsafe|sparks?|escalate|forward|unable to|cannot continue|need help|unavailable part|problem with)\b', re.I)


RATE_LIMIT = 30            # messages per number per hour
LINK_HELP = ('This number is not linked to CallFlow. In CallFlow open Profile, WhatsApp assistant, '
             'Generate link command, and send that command here from the phone number on your profile.')


class Agent:
    def __init__(self, inbox, bridge, model, help_articles=()):
        self.inbox = inbox
        self.bridge = bridge
        self.model = model
        self.assistant = Assistant(model, list(help_articles), inbox)

    def lookup_field(self, text):
        for pattern, field in (
            (r'assigned by|who assigned', 'assignedBy'), (r'assigned to|assignee', 'assignedTo'),
            (r'address|location', 'address'), (r'phone|contact number', 'phone'),
            (r'customer(?:\x27s)? name', 'customerName'), (r'category', 'category'),
            (r'instructions|engineer remark', 'engineerRemark'), (r'problem|fault', 'problem'),
            (r'status|still pending|still open', 'status'),
        ):
            if re.search(r'\b(?:' + pattern + r')\b', text, re.I):
                return field
        return None

    def help_reply(self, text, identity):
        role, workspace = identity['role'], identity['workspaceId']
        articles = [Article(title, body, frozenset({role}), 1) for title, body in HELP.values()]
        # Retrieval uses reviewed help only. Groq can select evidence but never write CRM facts.
        candidates = search(articles, text, role=role, workspace_id=workspace)
        if re.search(r'\b(visited|visit remark)\b', text, re.I):
            return HELP['visit'][1]
        if re.search(r'\b(complet\w*)\b', text, re.I):
            return HELP['complete'][1]
        if re.search(r'\b(find|view|see)\b.*\b(assign\w*|my calls)\b', text, re.I):
            return HELP['assigned'][1]
        if candidates:
            redacted = ' '.join(word for word in re.findall(r'[a-z]+', text.lower()) if word in HELP_WORDS)[:350]
            try:
                choice = self.model.complete([
                    {'role': 'system', 'content': 'Choose the matching CallFlow help article by its number. '
                     'Return 0 if unrelated or unsupported. Output only the number. Titles: ' +
                     json.dumps([article.title for article in candidates])},
                    {'role': 'user', 'content': redacted},
                ]).strip()
                if choice in {str(i) for i in range(1, len(candidates) + 1)}:
                    return candidates[int(choice) - 1].body
            except Unavailable:
                pass
        return 'I couldn’t find approved help for that. Try asking how to mark a call visited or complete a call.'

    def answer(self, item):
        sender, text = item['sender'], item['text'].strip()
        reply_to = item.get('reply_to')
        token, actor = self.inbox.session(sender)

        def crm(operation, **data):
            return self.bridge(sender=sender, token=token, operation=operation, **data)

        # Fixed commands never pass through the model.
        if text.upper() in {'UNLINK', 'STOP'}:
            self.inbox.unlink(sender)
            return 'Your WhatsApp access to CallFlow has been disconnected.'
        if text.upper().startswith('LINK '):
            token = text[5:].strip()
            try:
                result = crm('link')
                if self.inbox.link(sender, result):
                    return ('WhatsApp linked for 24 hours. Ask me anything about your CallFlow work, '
                            'for example "my open calls" or "how do I complete a call?".')
                return 'That link was already used. Generate a new one in your CallFlow profile.'
            except BridgeError as exc:
                return ('Generate a fresh link in your CallFlow profile and send it from your profile number.'
                        if exc.status == 403 else 'CallFlow is temporarily unavailable. Try again shortly.')
        if not token:
            return LINK_HELP if self.inbox.notice_due(sender, 'unlinked', 86400) else None
        if not text:
            return None
        if not self.inbox.allow(sender, RATE_LIMIT, 3600):
            return ('You have sent a lot of messages. Please wait a while before asking again.'
                    if self.inbox.notice_due(sender, 'rate', 3600) else None)
        action = re.fullmatch(r'(confirm|cancel) ([0-9a-f]{8})', text, re.I)
        try:
            identity = crm('identity')
            if identity['id'] != actor:
                self.inbox.unlink(sender)
                return None
            if action:
                return self.confirm(action, sender, actor, crm)
            reply = self.assistant.reply(sender, actor, text, identity, crm, reply_to)
            if reply is not None:
                return reply
            return self.rules(text, reply_to, identity, crm, sender)
        except BridgeError as exc:
            if exc.status == 403:
                self.inbox.unlink(sender)
                return 'Your link has expired or access changed. Generate a new link in CallFlow.'
            if exc.status == 404:
                return 'I couldn’t find an accessible call for that request.'
            return 'CallFlow is temporarily unavailable. Try again shortly.'

    def confirm(self, action, sender, actor, crm):
        issue = self.inbox.consume_issue(action[2].lower(), sender, actor)
        if not issue:
            return 'That confirmation has expired or already been used.'
        if action[1].lower() == 'cancel':
            return 'Escalation cancelled.'
        try:
            result = crm('escalate', callId=issue[0], summary=issue[1])
        except BridgeError as exc:
            if exc.status in {0, 503}:
                return 'I couldn’t verify whether the owners were notified. Check CallFlow before trying again.'
            raise
        return (f"Notified {result['count']} owner(s) in CallFlow."
                if result['count'] else 'No owner accounts matched the configured escalation role.')

    def rules(self, text, reply_to, identity, crm, sender):
        """Fixed-phrase answers, used only when no language model is available."""
        field = self.lookup_field(text)
        if not (WORK.search(text) or CALL_NUMBER.search(text) or (reply_to and (field or ISSUE.search(text)))):
            return None
        if not identity['canViewCalls']:
            return 'Your CallFlow role does not allow call access through WhatsApp.'
        if re.search(r'\bmy (?:active |open |assigned |pending )?calls\b', text, re.I) and not ISSUE.search(text):
            rows = crm('list')
            return ('Your latest open assigned calls:\n' + '\n'.join(
                f"#{row['id']} · {row['status']} · {row['category']}" for row in rows)
                if rows else 'You have no open assigned calls.')
        if re.search(r'\bhow (?:do|can|to)\b', text, re.I) and not ISSUE.search(text):
            return self.help_reply(text, identity)
        ids = {int(next(group for group in match.groups() if group)) for match in CALL_NUMBER.finditer(text)}
        if len(ids) > 1:
            return 'Please ask about one call at a time.'
        reference = dict(callId=next(iter(ids), None), replyTo=reply_to)
        if ISSUE.search(text):
            if not ids and not reply_to:
                return 'Which call needs attention? Include its call ID and describe the issue.'
            record = crm('call', field='status', **reference)
            code = secrets.token_hex(4)
            summary = ' '.join(text.split())[:500]
            self.inbox.issue(code, sender, identity['id'], record['id'], summary)
            return (f"Forward this issue for call #{record['id']} to your workspace owners?\n"
                    f"{summary}\nReply CONFIRM {code} to send or CANCEL {code} to discard.")
        if field and (ids or reply_to):
            record = crm('call', field=field, **reference)
            return f"Call #{record['id']} · {FIELDS[field]}: {record.get(field) or 'Not recorded'}"
        if field:
            return 'Which call do you mean? Include its call ID or reply to the assignment alert.'
        return 'Ask for an allowed call field, such as status, address, or engineer instructions.'
