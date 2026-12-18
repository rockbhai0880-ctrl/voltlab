CREATE TABLE IF NOT EXISTS owners (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  sub TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS kv (
  owner TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (owner, key)
);
