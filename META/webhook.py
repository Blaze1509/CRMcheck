"""Pure webhook validation and bounded message extraction."""
import hashlib
import hmac
import json


def verify_signature(raw: bytes, signature: str, secret: str) -> bool:
    if not secret or not signature.isascii() or not signature.startswith("sha256="):
        return False
    expected = "sha256=" + hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def messages(raw: bytes, phone_id: str, business_id: str, allowed_sender: str | None = None):
    """Text messages for our number. With allowed_sender set (single-number pilot) every other sender is dropped."""
    payload = json.loads(raw)
    if not phone_id or not business_id or payload.get("object") != "whatsapp_business_account":
        return []
    result = []
    for entry in payload.get("entry", []):
        if entry.get("id") != business_id:
            continue
        for change in entry.get("changes", []):
            value = change.get("value", {})
            if change.get("field") != "messages" or value.get("metadata", {}).get("phone_number_id") != phone_id:
                continue
            for msg in value.get("messages", []):
                sender, message_id = msg.get("from"), msg.get("id")
                if allowed_sender and sender != allowed_sender:
                    continue
                body = msg.get("text", {}).get("body")
                if (msg.get("type") == "text" and isinstance(sender, str) and sender.isdigit()
                        and 8 <= len(sender) <= 15 and isinstance(message_id, str) and 0 < len(message_id) <= 255
                        and isinstance(body, str) and 0 < len(body) <= 4096):
                    timestamp = msg.get("timestamp", "")
                    result.append({"id": message_id, "sender": sender, "text": body,
                                   "timestamp": int(timestamp) if isinstance(timestamp, str) and timestamp.isascii()
                                   and timestamp.isdigit() and len(timestamp) <= 12 else 0,
                                   "reply_to": msg.get("context", {}).get("id")})
    return result
