"""Durable inbound webhook inbox. SQLite is for a single local instance only."""
import json
import sqlite3
import time
from contextlib import closing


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
            db.execute("INSERT OR REPLACE INTO links VALUES (?,?,?)", (sender, result['token'], result['id']))
            return True

    def unlink(self, sender):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("DELETE FROM links WHERE sender=?", (sender,))
            db.execute("DELETE FROM issues WHERE sender=?", (sender,))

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

    def recover(self):
        # An interrupted operation may already have reached CRM or Meta.
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("UPDATE inbox SET state='UNKNOWN',payload='',sender='' WHERE state='PROCESSING'")
            db.execute("UPDATE agent_outbox SET state='UNKNOWN',body='',sender='' WHERE state='PROCESSING'")
