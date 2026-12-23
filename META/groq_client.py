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
    def _send(provider: Provider, messages: list[dict], options: dict | None = None):
        body = {"model": provider.model, "messages": messages, "temperature": 0, "max_completion_tokens": 512}
        if options:
            body.update(options)
        payload = json.dumps(body).encode()
        req = request.Request(GROQ_URL, data=payload, method="POST", headers={
            "Authorization": "Bearer " + provider.api_key, "Content-Type": "application/json"})
        try:
            timeout = 20 if options else 5
            with request.build_opener(NoRedirect).open(req, timeout=timeout) as response:
                return response.status, dict(response.headers), response.read(262144)
        except error.HTTPError as exc:
            with exc:
                return exc.code, dict(exc.headers), b""

    def complete(self, messages: list[dict]) -> str:
        message = self._request(messages, None)
        answer = message.get("content")
        if isinstance(answer, str) and answer.strip():
            return answer.strip()
        raise Unavailable("No model provider is currently available")

    def chat(self, messages: list[dict], tools: list[dict]) -> dict:
        """One assistant turn with tool use: {'content': str | None, 'tool_calls': [...]}."""
        options = {"tools": tools, "tool_choice": "auto", "max_completion_tokens": 1024, "temperature": 0.2}
        if any(provider.model.startswith("openai/gpt-oss") for provider in self.providers):
            options["reasoning_effort"] = "low"
        message = self._request(messages, options)
        calls = message.get("tool_calls") or []
        if not isinstance(calls, list):
            calls = []
        content = message.get("content")
        return {"content": content if isinstance(content, str) else None, "tool_calls": calls}

    def _request(self, messages: list[dict], options: dict | None) -> dict:
        for provider in self.providers:
            if self.cooldowns.get(provider.quota_group, 0) > self.clock():
                continue
            try:
                status, headers, payload = (self.transport(provider, messages, options) if options
                                            else self.transport(provider, messages))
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
                message = json.loads(payload)["choices"][0]["message"]
            except (KeyError, IndexError, TypeError, ValueError):
                continue
            if isinstance(message, dict) and (message.get("content") or message.get("tool_calls")):
                return message
        raise Unavailable("No model provider is currently available")
