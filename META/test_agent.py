import hashlib
import hmac
from http.server import HTTPServer
import json
from pathlib import Path
import tempfile
from threading import Event, Thread
import time
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from agent import Agent, BridgeError
from groq_client import GroqClient
from inbox import Inbox
from server import handler, run_worker


class AgentTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.inbox = Inbox(str(Path(directory.name) / 'test.sqlite'))
        self.inbox.initialize()
        self.owner_alerts = []
        self.actor = {'id': 17, 'role': 'ENGINEER', 'workspaceId': 1, 'canViewCalls': True}
        self.sender = '919876543210'
        self.agent = Agent(self.inbox, self.bridge, GroqClient([]))

    def bridge(self, sender, token, operation, **data):
        if operation == 'link' and token == 'test-ticket':
            return {'ticket': 'nonce', 'token': 'test-session', 'id': 17}
        if sender != self.sender or token != 'test-session':
            raise BridgeError(403)
        if operation == 'identity':
            return self.actor
        if operation == 'call' and (data['callId'] == 125 or data['replyTo'] == 'assigned-alert'):
            return {'id': 125, data['field']: 'ASSIGNED'}
        if operation == 'escalate':
            self.owner_alerts.append(data)
            return {'count': 2}
        raise BridgeError(404)

    def answer(self, text, reply_to=None):
        return self.agent.answer({'sender': self.sender, 'text': text, 'reply_to': reply_to})

    def test_issue_only_forwards_once_after_confirmation(self):
        self.assertIn('not linked', self.answer('Status of call 125'))
        self.assertIsNone(self.answer('Status of call 125'))  # the notice is sent once a day
        self.assertIn('linked', self.answer('LINK test-ticket'))
        self.assertIn('already used', self.answer('LINK test-ticket'))
        self.assertIsNone(self.answer('What is the weather?'))
        self.assertIn('ASSIGNED', self.answer('What status?', 'assigned-alert'))
        self.assertIn('accessible call', self.answer('Status of call 126'))
        prompt = self.answer('Urgent issue with call 125. Required part unavailable.')
        self.assertEqual(self.owner_alerts, [])
        command = prompt.split('Reply ')[1].split(' to send')[0]
        self.assertIn('Notified 2', self.answer(command))
        self.assertIn('already been used', self.answer(command))
        self.assertEqual(len(self.owner_alerts), 1)
        self.actor['canViewCalls'] = False
        self.assertIn('role does not allow', self.answer('Status of call 125'))

    def test_http_webhook_to_reply_queue(self):
        self.answer('LINK test-ticket')
        config = {'META_WEBHOOK_VERIFY_TOKEN': 'verify', 'META_APP_SECRET': 'secret',
                  'META_PHONE_NUMBER_ID': '123', 'META_BUSINESS_ACCOUNT_ID': '456',
                  'META_PILOT_PHONE': self.sender}
        paused = Event()
        enabled = lambda: not paused.is_set()
        server = HTTPServer(('127.0.0.1', 0), handler(config, self.inbox, enabled))
        self.addCleanup(server.server_close)
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(server.shutdown)
        url = f'http://127.0.0.1:{server.server_port}/webhook'
        with urlopen(url + '?hub.mode=subscribe&hub.verify_token=verify&hub.challenge=42', timeout=3) as result:
            self.assertEqual(result.read(), b'42')
        message = {'id': 'test-message', 'type': 'text', 'from': self.sender,
                   'timestamp': str(int(time.time())), 'text': {'body': 'Status of call 125'}}
        raw = json.dumps({'object': 'whatsapp_business_account', 'entry': [{'id': '456', 'changes': [
            {'field': 'messages', 'value': {'metadata': {'phone_number_id': '123'}, 'messages': [
                message, {**message, 'from': '919876543211', 'id': 'excluded-customer'}]}}
        ]}]}).encode()
        signature = 'sha256=' + hmac.new(b'secret', raw, hashlib.sha256).hexdigest()
        with self.assertRaises(HTTPError) as denied:
            urlopen(Request(url, data=raw), timeout=3)
        self.assertEqual(denied.exception.code, 403)
        denied.exception.close()
        paused.set()
        with urlopen(Request(url, data=raw, headers={'X-Hub-Signature-256': signature}), timeout=3) as result:
            self.assertEqual(result.status, 200)
        self.assertIsNone(self.inbox.claim('inbox', 'message_id'))
        paused.clear()
        for _ in range(2):
            with urlopen(Request(url, data=raw, headers={'X-Hub-Signature-256': signature}), timeout=3) as result:
                self.assertEqual(result.status, 200)
        stop = Event()
        sent = []

        def send(item):
            sent.append(item['body'])
            stop.set()
            return {'messages': [{'id': 'sent'}]}

        worker = Thread(target=run_worker, args=(self.inbox, self.agent, send, stop, self.sender, enabled), daemon=True)
        worker.start()
        try:
            self.assertTrue(stop.wait(3))
        finally:
            stop.set()
            worker.join(3)
        self.assertEqual(sent, ['Call #125 · Status: ASSIGNED'])
        self.assertIsNone(self.inbox.claim('inbox', 'message_id'))
