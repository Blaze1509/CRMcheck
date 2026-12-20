import hashlib
import hmac
import json
import os
import tempfile
import unittest

from groq_client import GroqClient, Provider, Unavailable
from inbox import Inbox
from webhook import messages, verify_signature


class ComponentTests(unittest.TestCase):
    def test_inbox_deduplicates_replayed_batches(self):
        with tempfile.TemporaryDirectory() as directory:
            inbox = Inbox(os.path.join(directory, 'inbox.sqlite'))
            inbox.initialize()
            item = {'id': 'message1', 'sender': '919876543210', 'text': 'Hello'}
            self.assertEqual(inbox.add_batch([item]), 1)
            self.assertEqual(inbox.add_batch([item]), 0)

    def test_signature_checks_exact_bytes(self):
        body = b'{"a":1}'
        signature = 'sha256=' + hmac.new(b'secret', body, hashlib.sha256).hexdigest()
        self.assertTrue(verify_signature(body, signature, 'secret'))
        self.assertFalse(verify_signature(body + b' ', signature, 'secret'))
        self.assertFalse(verify_signature(body, signature, ''))

    def test_webhook_filters_account_and_phone(self):
        raw = json.dumps({'object': 'whatsapp_business_account', 'entry': [{'id': 'account', 'changes': [
            {'field': 'messages', 'value': {'metadata': {'phone_number_id': 'phone'}, 'messages': [
                {'id': 'id1', 'from': '919876543210', 'type': 'text', 'text': {'body': 'Hello'}}]}}]}]}).encode()
        self.assertEqual(len(messages(raw, 'phone', 'account', '919876543210')), 1)
        self.assertEqual(messages(raw, 'other', 'account', '919876543210'), [])
        self.assertEqual(messages(raw, 'phone', 'other', '919876543210'), [])
        self.assertEqual(messages(raw, 'phone', 'account', '919876543211'), [])

    def test_rate_limit_respects_shared_group_and_falls_back(self):
        called = []
        providers = [Provider('first', 'model', 'group1'), Provider('second', 'model', 'group1'),
                     Provider('third', 'model', 'group2')]
        def transport(provider, _messages):
            called.append(provider.api_key)
            if provider.api_key == 'first':
                return 429, {'Retry-After': '20'}, b''
            return 200, {}, b'{"choices":[{"message":{"content":"ok"}}]}'
        client = GroqClient(providers, transport, clock=lambda: 10)
        self.assertEqual(client.complete([]), 'ok')
        self.assertEqual(called, ['first', 'third'])
        self.assertEqual(client.cooldowns['group1'], 30)

    def test_unavailable_when_all_fail(self):
        client = GroqClient([Provider('key', 'model', 'group')], lambda *_: (503, {}, b''))
        with self.assertRaises(Unavailable):
            client.complete([])


if __name__ == '__main__':
    unittest.main()
