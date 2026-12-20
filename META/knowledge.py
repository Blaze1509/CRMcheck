"""Search reviewed help articles without sending restricted documents to a model."""

from dataclasses import dataclass
import re


@dataclass(frozen=True)
class Article:
    title: str
    body: str
    roles: frozenset[str]
    workspace_id: int


def search(articles: list[Article], query: str, *, role: str, workspace_id: int, limit: int = 3) -> list[Article]:
    """Filter access before ranking; no wildcard role or cross-workspace access."""
    terms = set(re.findall(r"[a-z0-9]+", query.lower()))
    if not terms or limit <= 0:
        return []
    ranked = []
    for article in articles:
        if article.workspace_id != workspace_id or role not in article.roles:
            continue
        words = set(re.findall(r"[a-z0-9]+", (article.title + " " + article.body).lower()))
        score = len(terms & words)
        if score:
            ranked.append((score, article.title, article))
    ranked.sort(key=lambda item: (-item[0], item[1]))
    return [item[2] for item in ranked[:limit]]
