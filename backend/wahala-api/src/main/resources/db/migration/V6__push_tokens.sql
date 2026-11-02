-- Browser push: one row per browser/device a person turned notifications on for.
CREATE TABLE push_tokens (
                             id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                             user_id      UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
                             token        TEXT NOT NULL UNIQUE,
                             user_agent   VARCHAR(300),
                             created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
                             last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_push_tokens_user ON push_tokens (user_id);
