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

-- Bind the pre-existing account once. Empty installations are provisioned by the operator.
WITH boot AS (
 INSERT INTO documents(path,parent,data) VALUES ('system/owner-v1','system','{}')
 ON CONFLICT DO NOTHING RETURNING path
)
INSERT INTO documents(path,parent,data)
 SELECT 'admins/'||(h.data->>'uid'),'admins','{"owner":true}'::jsonb
 FROM boot, documents h JOIN documents p ON p.path='profiles/'||(h.data->>'uid')
 WHERE h.path='handles/leehoon' AND p.data->>'handle'='leehoon'
 ON CONFLICT DO NOTHING;
