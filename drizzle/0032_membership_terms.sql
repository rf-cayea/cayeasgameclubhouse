CREATE TABLE IF NOT EXISTS membership_reviews (
 id TEXT PRIMARY KEY,
 version TEXT NOT NULL,
 opened_at INTEGER NOT NULL,
 viewed_at INTEGER,
 accepted_at INTEGER,
 age_band TEXT CHECK(age_band IN ('teen','adult')),
 parent_permission INTEGER NOT NULL DEFAULT 0 CHECK(parent_permission IN (0,1)),
 expires_at INTEGER NOT NULL,
 claimed_by TEXT
);
CREATE INDEX IF NOT EXISTS membership_reviews_expiry ON membership_reviews(expires_at);
CREATE TABLE IF NOT EXISTS membership_terms (
 user_id TEXT NOT NULL,
 version TEXT NOT NULL,
 viewed_at INTEGER NOT NULL,
 accepted_at INTEGER NOT NULL,
 age_band TEXT NOT NULL CHECK(age_band IN ('teen','adult')),
 parent_permission INTEGER NOT NULL CHECK(parent_permission IN (0,1)),
 activated_at INTEGER NOT NULL,
 PRIMARY KEY(user_id,version),
 CHECK(age_band='adult' OR parent_permission=1)
);
