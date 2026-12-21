"""Groq inference with bounded fallback and shared-quota cooldowns."""
from __future__ import annotations

from dataclasses import dataclass
import json
import time
from urllib import error, request

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"

class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


@dataclass(frozen=True)
class Provider:
    api_key: str
    model: str
    quota_group: str


class Unavailable(Exception):
    pass


class GroqClient:
    def __init__(self, providers: list[Provider], transport=None, clock=time.monotonic):
        self.providers = [provider for provider in providers if provider.api_key]
        self.transport = transport or self._send
        self.clock = clock
        self.cooldowns: dict[str, float] = {}

    @staticmethod
    def _send(provider: Provider, messages: list[dict]):
        payload = json.dumps({"model": provider.model, "messages": messages, "temperature": 0,
                              "max_completion_tokens": 512}).encode()
        req = request.Request(GROQ_URL, data=payload, method="POST", headers={
            "Authorization": "Bearer " + provider.api_key, "Content-Type": "application/json"})
        try:
            with request.build_opener(NoRedirect).open(req, timeout=5) as response:
                return response.status, dict(response.headers), response.read(65536)
        except error.HTTPError as exc:
            with exc:
                return exc.code, dict(exc.headers), b""

    def complete(self, messages: list[dict]) -> str:
        for provider in self.providers:
            if self.cooldowns.get(provider.quota_group, 0) > self.clock():
                continue
            try:
                status, headers, payload = self.transport(provider, messages)
            except (OSError, TimeoutError):
                continue
            if status == 429:
                try:
                    seconds = max(1, int(headers.get("Retry-After", headers.get("retry-after", "60"))))
                except (ValueError, TypeError):
                    seconds = 60
                self.cooldowns[provider.quota_group] = self.clock() + seconds
                continue
            if status != 200:
                continue
            try:
                answer = json.loads(payload)["choices"][0]["message"]["content"]
                if isinstance(answer, str) and answer.strip():
                    return answer.strip()
            except (KeyError, IndexError, TypeError, ValueError):
                continue
        raise Unavailable("No model provider is currently available")
