CREATE SEQUENCE IF NOT EXISTS doc_version;
CREATE TABLE IF NOT EXISTS documents (
 path text PRIMARY KEY,
 parent text NOT NULL,
 data jsonb NOT NULL CHECK (jsonb_typeof(data)='object'),
 version bigint NOT NULL DEFAULT nextval('doc_version'),
 sprite text
);
CREATE INDEX IF NOT EXISTS documents_parent ON documents(parent);
CREATE TABLE IF NOT EXISTS discarded_sprites (key text PRIMARY KEY, expired_at timestamptz DEFAULT now());
