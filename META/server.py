"""Run with Python 3.11+ from META: python server.py."""
import hmac
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import logging
import os
from pathlib import Path
import re
from threading import Event, Thread
import time
from urllib.parse import parse_qs, urlsplit

from agent import Agent, BridgeError, post
from groq_client import GroqClient, Provider
from inbox import Inbox
from knowledge import load_help
from webhook import messages, verify_signature

ROOT = Path(__file__).resolve().parent
MAX_BODY = 1024 * 1024


def load_config():
    config = {}
    path = ROOT / '.env'
    if path.is_file():
        for line in path.read_text(encoding='utf-8-sig').splitlines():
            line = line.strip()
            if line and not line.startswith('#') and '=' in line:
                key, value = line.split('=', 1)
                config[key.strip()] = value.strip().strip("'\"")
    config.update(os.environ)
    return config


def handler(config, inbox, enabled):
    class Handler(BaseHTTPRequestHandler):
        def setup(self):
            self.request.settimeout(8)
            super().setup()

        def log_message(self, *_):
            pass  # The verification request URL contains the verify token.

        def respond(self, status, body=b''):
            self.send_response(status)
            self.send_header('Content-Type', 'text/plain; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            url = urlsplit(self.path)
            if url.path == '/health':
                return self.respond(200, b'ok')
            if url.path != '/webhook':
                return self.respond(404)
            query = parse_qs(url.query)
            token = query.get('hub.verify_token', [''])[0]
            challenge = query.get('hub.challenge', [''])[0]
            if (query.get('hub.mode') == ['subscribe'] and re.fullmatch(r'[0-9]{1,100}', challenge)
                    and hmac.compare_digest(token.encode(), config['META_WEBHOOK_VERIFY_TOKEN'].encode())):
                return self.respond(200, challenge.encode())
            self.respond(403)

        def do_POST(self):
            if self.path != '/webhook':
                return self.respond(404)
            length = self.headers.get('Content-Length', '')
            if not re.fullmatch(r'[0-9]{1,8}', length):
                return self.respond(411)
            if not 0 < int(length) <= MAX_BODY:
                return self.respond(413)
            raw = self.rfile.read(int(length))
            if not verify_signature(raw, self.headers.get('X-Hub-Signature-256', ''), config['META_APP_SECRET']):
                return self.respond(403)
            if not enabled():
                return self.respond(200)
            try:
                batch = messages(raw, config['META_PHONE_NUMBER_ID'], config['META_BUSINESS_ACCOUNT_ID'],
                                 config.get('META_PILOT_PHONE') or None)
            except (ValueError, AttributeError, TypeError):
                return self.respond(400)
            if not batch:
                return self.respond(200)
            try:
                for item in batch:
                    # Never store what an unlinked number wrote, except a LINK command; they only get a link notice.
                    if not item['text'].strip().upper().startswith('LINK ') and not inbox.is_linked(item['sender']):
                        item.update(text='', reply_to=None, unlinked=True)
                inbox.add_batch(batch)
            except Exception:
                logging.error('Could not persist incoming WhatsApp batch')
                return self.respond(503)
            self.respond(200)

    return Handler


def run_worker(inbox, agent, send, stop, allowed_sender, enabled):
    next_cleanup = 0
    while not stop.is_set():
        try:
            if time.monotonic() >= next_cleanup:
                inbox.prune()
                next_cleanup = time.monotonic() + 60
            item = inbox.claim('agent_outbox', 'id')
            if item:
                state = 'EXPIRED'
                if (allowed_sender and item['sender'] != allowed_sender) or not enabled():
                    state = 'DISCARDED'
                elif item['expires'] > time.time():
                    try:
                        accepted = (send(item).get('messages') or [{}])[0]
                        state = 'ACCEPTED' if isinstance(accepted, dict) and accepted.get('id') else 'UNKNOWN'
                    except BridgeError as exc:
                        state = 'UNKNOWN' if exc.status == 0 or exc.status >= 500 else 'FAILED'
                        logging.warning('WhatsApp send %s (HTTP %s)', state, exc.status)
                inbox.finish_send(item, state)
            incoming = inbox.claim('inbox', 'message_id')
            if incoming:
                payload = json.loads(incoming['payload'])
                timestamp = payload.get('timestamp', 0)
                now = time.time()
                expiry = min(timestamp, now) + 23 * 3600 + 55 * 60
                reply = None
                if ((not allowed_sender or incoming['sender'] == allowed_sender) and enabled()
                        and timestamp <= now + 300 and expiry > now):
                    try:
                        reply = agent.answer(payload)
                    except Exception:
                        logging.error('Could not process incoming WhatsApp message')
                inbox.finish(incoming, reply, expiry)
            if not item and not incoming:
                stop.wait(0.25)
        except Exception:
            logging.error('META queue worker could not complete a database or delivery operation')
            stop.wait(2)


def main():
    logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
    config = load_config()
    if config.get('META_AGENT_ENABLED', '').lower() != 'true':
        raise SystemExit('Set META_AGENT_ENABLED=true in META/.env to start.')
    required = ('META_WEBHOOK_VERIFY_TOKEN', 'META_APP_SECRET', 'META_PHONE_NUMBER_ID',
                'META_BUSINESS_ACCOUNT_ID', 'META_ACCESS_TOKEN', 'META_BRIDGE_SECRET')
    missing = [name for name in required if not config.get(name)]
    if missing:
        raise SystemExit('Missing settings: ' + ', '.join(missing))
    version = config.get('META_API_VERSION', 'v27.0')
    phone = config['META_PHONE_NUMBER_ID']
    # Optional single-number pilot. Empty: every staff member who links from their profile number can use it.
    allowed_sender = config.get('META_PILOT_PHONE', '').strip().removeprefix('+') or None
    if allowed_sender and not re.fullmatch(r'[1-9][0-9]{7,14}', allowed_sender):
        raise SystemExit('META_PILOT_PHONE must be empty or one international number with country code.')
    config['META_PILOT_PHONE'] = allowed_sender or ''
    if (not re.fullmatch(r'v\d+\.\d+', version) or not re.fullmatch(r'[0-9]+', phone)
            or not re.fullmatch(r'[0-9]+', config['META_BUSINESS_ACCOUNT_ID'])
            or len(config['META_BRIDGE_SECRET']) < 32
            or config.get('META_ALLOWED_WORKSPACE_ID', '1') != '1'):
        raise SystemExit('Check the Meta IDs, Graph version, bridge secret and workspace setting.')
    crm = config.get('META_CRM_URL', 'http://127.0.0.1:4000').rstrip('/')
    url = urlsplit(crm)
    if (url.username or url.password or url.query or url.fragment or url.path or
            url.scheme not in {'http', 'https'} or url.hostname not in {'localhost', '127.0.0.1', '::1'}):
        raise SystemExit('META_CRM_URL must point to the local development CRM.')
    def bridge(**data):
        if not enabled():
            raise BridgeError(503)
        return post(crm + '/internal/meta', config['META_BRIDGE_SECRET'], data)

    kill_file = ROOT / '.meta-stop'

    def enabled():
        return not kill_file.exists()

    if not enabled():
        raise SystemExit('META is paused by META/.meta-stop.')
    try:
        check = {'operation': 'pilotCheck', **({'sender': allowed_sender} if allowed_sender else {})}
        if bridge(**check) != {'ready': True}:
            raise SystemExit('The CRM did not confirm its local development pilot configuration.')
    except BridgeError as exc:
        raise SystemExit(f'CRM pilot check failed (HTTP {exc.status}). Check the local database, allowlist and shared secret.') from None
    providers = [
        Provider(config.get(f'GROQ_API_KEY_{i}', ''), config.get('GROQ_MODEL', 'openai/gpt-oss-20b'),
                 config.get(f'GROQ_QUOTA_GROUP_{i}') or 'groq_org_1') for i in range(1, 6)
    ]
    if not any(provider.api_key for provider in providers):
        logging.warning('No GROQ_API_KEY_n set: only the fixed commands will work, not free-form questions.')
    inbox = Inbox(str(ROOT / config.get('META_INBOX_PATH', 'meta-pilot.sqlite3')))
    inbox.initialize()
    agent = Agent(inbox, bridge, GroqClient(providers), load_help(ROOT / 'help_articles.json'))

    def send(item):
        if not enabled() or (allowed_sender and item['sender'] != allowed_sender):
            raise BridgeError(403)
        return post(f'https://graph.facebook.com/{version}/{phone}/messages', config['META_ACCESS_TOKEN'], {
            'messaging_product': 'whatsapp', 'to': item['sender'], 'type': 'text',
            'context': {'message_id': item['id']}, 'text': {'body': item['body'], 'preview_url': False},
        })

    stop = Event()
    port = int(config.get('META_PORT', '8090'))
    with HTTPServer(('127.0.0.1', port), handler(config, inbox, enabled)) as server:
        inbox.recover()
        worker = Thread(target=run_worker, args=(inbox, agent, send, stop, allowed_sender, enabled))
        worker.start()
        logging.info('META listening on http://127.0.0.1:%s', port)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            stop.set()
            worker.join()


if __name__ == '__main__':
    main()
