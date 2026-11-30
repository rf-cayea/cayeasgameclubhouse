CREATE TABLE IF NOT EXISTS support_tickets (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL,
 account_email TEXT NOT NULL,
 subject TEXT NOT NULL CHECK(subject IN ('report-user','bugs','feedback','account','business')),
 message TEXT NOT NULL,
 area TEXT NOT NULL,
 reported_user TEXT NOT NULL,
 device TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS support_tickets_user ON support_tickets(user_id,created_at);
CREATE TABLE IF NOT EXISTS support_mail (
 ticket_id TEXT NOT NULL REFERENCES support_tickets(id),
 kind TEXT NOT NULL CHECK(kind IN ('inbox','ack')),
 status TEXT NOT NULL CHECK(status IN ('queued','sending','retry','sent')),
 attempts INTEGER NOT NULL,
 retry_at INTEGER NOT NULL,
 lease_until INTEGER NOT NULL,
 sent_at INTEGER,
 message_id TEXT,
 PRIMARY KEY(ticket_id,kind)
);
