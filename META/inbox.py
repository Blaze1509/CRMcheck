"""Durable inbound webhook inbox. SQLite is for a single local instance only."""
import json
import sqlite3
import time
from contextlib import closing


HISTORY_SECONDS = 30 * 60
HISTORY_TURNS = 6


class Inbox:
    def __init__(self, path: str):
        self.path = path

    def initialize(self):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("""CREATE TABLE IF NOT EXISTS inbox (
                message_id TEXT PRIMARY KEY, sender TEXT NOT NULL, payload TEXT NOT NULL,
                received_at REAL NOT NULL, state TEXT NOT NULL DEFAULT 'PENDING')""")
            db.executescript("""
                CREATE TABLE IF NOT EXISTS links (sender TEXT PRIMARY KEY, token TEXT NOT NULL, actor INTEGER NOT NULL);
                CREATE TABLE IF NOT EXISTS tickets (ticket TEXT PRIMARY KEY, expires REAL NOT NULL);
                CREATE TABLE IF NOT EXISTS issues (
                    code TEXT PRIMARY KEY, sender TEXT NOT NULL, actor INTEGER NOT NULL,
                    call_id INTEGER NOT NULL, summary TEXT NOT NULL, expires REAL NOT NULL);
                CREATE TABLE IF NOT EXISTS agent_outbox (
                    id TEXT PRIMARY KEY, sender TEXT NOT NULL, body TEXT NOT NULL, expires REAL NOT NULL,
                    state TEXT NOT NULL DEFAULT 'PENDING');
                -- Short conversation memory so follow-ups ("and its address?") work; expires after 30 minutes.
                CREATE TABLE IF NOT EXISTS history (
                    sender TEXT NOT NULL, actor INTEGER NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL, at REAL NOT NULL);
                CREATE INDEX IF NOT EXISTS history_sender ON history (sender, at);
                -- Per-number message counts (rate limit) and one-off notices.
                CREATE TABLE IF NOT EXISTS usage (sender TEXT NOT NULL, at REAL NOT NULL);
                CREATE INDEX IF NOT EXISTS usage_sender ON usage (sender, at);
                CREATE TABLE IF NOT EXISTS notices (sender TEXT NOT NULL, kind TEXT NOT NULL, at REAL NOT NULL,
                    PRIMARY KEY (sender, kind));
            """)

    def add_batch(self, batch: list[dict]) -> int:
        """Insert a whole batch transactionally; webhook redelivery is harmless."""
        with closing(sqlite3.connect(self.path, timeout=5)) as db, db:
            before = db.total_changes
            for item in batch:
                db.execute("INSERT OR IGNORE INTO inbox (message_id, sender, payload, received_at) VALUES (?, ?, ?, ?)",
                           (item['id'], item['sender'], json.dumps(item, ensure_ascii=False), time.time()))
            return db.total_changes - before

    def claim(self, table: str, key: str):
        if (table, key) not in {('inbox', 'message_id'), ('agent_outbox', 'id')}:
            raise ValueError('Unknown queue')
        with closing(sqlite3.connect(self.path)) as db, db:
            db.row_factory = sqlite3.Row
            row = db.execute(f"""UPDATE {table} SET state = 'PROCESSING' WHERE {key} =
                (SELECT {key} FROM {table} WHERE state = 'PENDING' ORDER BY rowid LIMIT 1)
                RETURNING *""").fetchone()
            return dict(row) if row else None

    def finish(self, item, reply, expiry):
        with closing(sqlite3.connect(self.path)) as db, db:
            if reply and expiry > time.time():
                db.execute("INSERT OR IGNORE INTO agent_outbox (id,sender,body,expires) VALUES (?,?,?,?)",
                           (item['message_id'], item['sender'], reply[:3500], expiry))
            db.execute("UPDATE inbox SET state='DONE', payload='', sender='' WHERE message_id=?", (item['message_id'],))

    def finish_send(self, item, status):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("UPDATE agent_outbox SET state=?, body='', sender='' WHERE id=?", (status, item['id']))

    def session(self, sender):
        with closing(sqlite3.connect(self.path)) as db:
            row = db.execute("SELECT token, actor FROM links WHERE sender=?", (sender,)).fetchone()
            return row if row else (None, None)

    def link(self, sender, result):
        with closing(sqlite3.connect(self.path)) as db, db:
            if not db.execute("INSERT OR IGNORE INTO tickets VALUES (?,?)",
                              (result['ticket'], time.time() + 600)).rowcount:
                return False
            db.execute("DELETE FROM issues WHERE sender=?", (sender,))
            db.execute("DELETE FROM history WHERE sender=?", (sender,))
            db.execute("INSERT OR REPLACE INTO links VALUES (?,?,?)", (sender, result['token'], result['id']))
            return True

    def is_linked(self, sender):
        with closing(sqlite3.connect(self.path)) as db:
            return db.execute("SELECT 1 FROM links WHERE sender=?", (sender,)).fetchone() is not None

    def unlink(self, sender):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("DELETE FROM links WHERE sender=?", (sender,))
            db.execute("DELETE FROM issues WHERE sender=?", (sender,))
            db.execute("DELETE FROM history WHERE sender=?", (sender,))

    def history(self, sender, actor):
        with closing(sqlite3.connect(self.path)) as db:
            rows = db.execute("SELECT role, content FROM history WHERE sender=? AND actor=? AND at>? ORDER BY at DESC, rowid DESC LIMIT ?",
                              (sender, actor, time.time() - HISTORY_SECONDS, HISTORY_TURNS)).fetchall()
        return [{'role': role, 'content': content} for role, content in reversed(rows)]

    def remember(self, sender, actor, role, content):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("INSERT INTO history VALUES (?,?,?,?,?)", (sender, actor, role, content, time.time()))

    def allow(self, sender, limit, window):
        """Count this message; False when the number sent more than `limit` messages within `window` seconds."""
        with closing(sqlite3.connect(self.path)) as db, db:
            now = time.time()
            db.execute("INSERT INTO usage VALUES (?,?)", (sender, now))
            count = db.execute("SELECT COUNT(*) FROM usage WHERE sender=? AND at>?", (sender, now - window)).fetchone()[0]
            return count <= limit

    def notice_due(self, sender, kind, period):
        """True at most once per `period` seconds for this number and kind."""
        with closing(sqlite3.connect(self.path)) as db, db:
            now = time.time()
            row = db.execute("SELECT at FROM notices WHERE sender=? AND kind=?", (sender, kind)).fetchone()
            if row and row[0] > now - period:
                return False
            db.execute("INSERT OR REPLACE INTO notices VALUES (?,?,?)", (sender, kind, now))
            return True

    def issue(self, code, sender, actor, call_id, summary):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("INSERT INTO issues VALUES (?,?,?,?,?,?)",
                       (code, sender, actor, call_id, summary, time.time() + 900))

    def consume_issue(self, code, sender, actor):
        with closing(sqlite3.connect(self.path)) as db, db:
            return db.execute("DELETE FROM issues WHERE code=? AND sender=? AND actor=? AND expires>?"
                              " RETURNING call_id, summary", (code, sender, actor, time.time())).fetchone()

    def prune(self):
        with closing(sqlite3.connect(self.path)) as db, db:
            now = time.time()
            db.execute("DELETE FROM issues WHERE expires<=?", (now,))
            db.execute("DELETE FROM tickets WHERE expires<=?", (now,))
            db.execute("DELETE FROM inbox WHERE received_at<?", (now - 8 * 86400,))
            db.execute("DELETE FROM agent_outbox WHERE expires<=?", (now,))
            db.execute("DELETE FROM history WHERE at<=?", (now - HISTORY_SECONDS,))
            db.execute("DELETE FROM usage WHERE at<=?", (now - 86400,))
            db.execute("DELETE FROM notices WHERE at<=?", (now - 86400,))

    def recover(self):
        # An interrupted operation may already have reached CRM or Meta.
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("UPDATE inbox SET state='UNKNOWN',payload='',sender='' WHERE state='PROCESSING'")
            db.execute("UPDATE agent_outbox SET state='UNKNOWN',body='',sender='' WHERE state='PROCESSING'")
