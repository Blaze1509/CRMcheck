"""Search reviewed help articles without sending restricted documents to a model."""

from dataclasses import dataclass
import json
from pathlib import Path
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


# ---- CallFlow website guide (help_articles.json) ----

STOP_WORDS = frozenset('a an and are can do does for from how i in is it me my of on or the to what when where which who why with you your'.split())


@dataclass(frozen=True)
class HelpArticle:
    id: str
    title: str
    pages: frozenset[str]
    keywords: str
    body: str


def load_help(path: Path) -> list[HelpArticle]:
    raw = json.loads(path.read_text(encoding='utf-8'))
    articles = []
    for item in raw:
        if not all(isinstance(item.get(key), str) and item[key] for key in ('id', 'title', 'keywords', 'body')):
            raise ValueError('Each help article needs id, title, keywords and body')
        if not isinstance(item.get('pages'), list) or not item['pages']:
            raise ValueError(f"Help article {item['id']} needs at least one page")
        articles.append(HelpArticle(item['id'], item['title'], frozenset(item['pages']), item['keywords'], item['body']))
    return articles


def visible_help(articles: list[HelpArticle], pages) -> list[HelpArticle]:
    """Only articles about website pages this user can open."""
    allowed = set(pages)
    return [article for article in articles if article.pages & allowed]


def search_help(articles: list[HelpArticle], query: str, pages, limit: int = 3) -> list[HelpArticle]:
    terms = set(re.findall(r'[a-z0-9]+', query.lower())) - STOP_WORDS
    if not terms or limit <= 0:
        return []
    ranked = []
    for article in visible_help(articles, pages):
        title = set(re.findall(r'[a-z0-9]+', article.title.lower()))
        keywords = set(re.findall(r'[a-z0-9]+', article.keywords.lower()))
        body = set(re.findall(r'[a-z0-9]+', article.body.lower()))
        # Prefix matching lets "visit" find "visited" and "assign" find "reassign".
        def hits(words):
            return sum(1 for term in terms if any(word.startswith(term) or term.startswith(word) for word in words if len(word) > 2))
        score = 3 * hits(title) + 2 * hits(keywords) + hits(body)
        if score:
            ranked.append((score, article.title, article))
    ranked.sort(key=lambda item: (-item[0], item[1]))
    return [item[2] for item in ranked[:limit]]
