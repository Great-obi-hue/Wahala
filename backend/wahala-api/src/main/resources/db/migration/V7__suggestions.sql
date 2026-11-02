-- "Ideas": people suggest features, others upvote, the owner sees what is most wanted.
CREATE TABLE suggestions (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title      VARCHAR(120) NOT NULL,
    details    VARCHAR(1000),
    status     VARCHAR(10) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'PLANNED', 'DONE', 'DECLINED')),
    hidden     BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_suggestions_created ON suggestions (created_at DESC);
CREATE INDEX idx_suggestions_user ON suggestions (user_id, created_at DESC);

CREATE TABLE suggestion_votes (
    suggestion_id UUID NOT NULL REFERENCES suggestions (id) ON DELETE CASCADE,
    user_id       UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (suggestion_id, user_id)
);
CREATE INDEX idx_suggestion_votes_user ON suggestion_votes (user_id);
