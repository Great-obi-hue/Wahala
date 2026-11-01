-- Reported content can be hidden (by enough reports, or by an admin) without being deleted
ALTER TABLE stories  ADD COLUMN hidden BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE comments ADD COLUMN hidden BOOLEAN NOT NULL DEFAULT FALSE;

-- Feed paging is "older than this (created_at, id)"; these indexes keep it fast at any size
CREATE INDEX idx_stories_visible_created
    ON stories (created_at DESC, id DESC) WHERE hidden = FALSE;
CREATE INDEX idx_stories_tag_visible_created
    ON stories (lesson_tag, created_at DESC, id DESC) WHERE hidden = FALSE;
CREATE INDEX idx_stories_circle_cursor ON stories (circle_id, created_at DESC, id DESC);
CREATE INDEX idx_stories_event_cursor  ON stories (event_id, created_at DESC, id DESC);
CREATE INDEX idx_stories_user_cursor   ON stories (user_id, created_at DESC, id DESC);

-- In-app notifications (the bell)
CREATE TABLE notifications (
                               id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                               user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                               type       VARCHAR(20) NOT NULL,   -- COMMENT | REPLY | MISTAKE_SAVED_ME | MESSAGE_REQUEST | EVENT_VERIFIED | BADGE
                               actor_id   UUID REFERENCES users(id) ON DELETE CASCADE,
                               ref_id     UUID,                   -- story / event / badge the notification is about
                               preview    VARCHAR(120),
                               created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                               read_at    TIMESTAMPTZ
);
CREATE INDEX idx_notifications_user_created ON notifications (user_id, created_at DESC, id DESC);
CREATE INDEX idx_notifications_unread ON notifications (user_id) WHERE read_at IS NULL;
-- someone toggling "Mistake saved me" on and off must not spam the author
CREATE UNIQUE INDEX uq_notifications_msm
    ON notifications (user_id, actor_id, ref_id) WHERE type = 'MISTAKE_SAVED_ME';
