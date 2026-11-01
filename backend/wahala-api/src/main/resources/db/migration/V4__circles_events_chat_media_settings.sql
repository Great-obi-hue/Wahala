-- ============ users ============
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio VARCHAR(300);
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(10) NOT NULL DEFAULT 'USER';
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- ============ settings ============
CREATE TABLE user_settings (
                               user_id          UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                               dm_policy        VARCHAR(10) NOT NULL DEFAULT 'CIRCLES',   -- EVERYONE | CIRCLES | NOBODY
                               notify_comments  BOOLEAN NOT NULL DEFAULT TRUE,
                               notify_messages  BOOLEAN NOT NULL DEFAULT TRUE,
                               notify_events    BOOLEAN NOT NULL DEFAULT TRUE,
                               updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ stories: photo / video / voice ============
ALTER TABLE stories ADD COLUMN media_type VARCHAR(10);          -- IMAGE | VIDEO | AUDIO
ALTER TABLE stories ADD COLUMN media_duration_s INT;
CREATE INDEX idx_stories_circle_created ON stories (circle_id, created_at DESC);
CREATE INDEX idx_stories_event_created ON stories (event_id, created_at DESC);

-- ============ circles ============
ALTER TABLE circles ADD COLUMN created_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE circles ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT now();
CREATE INDEX idx_circle_members_circle ON circle_members (circle_id);

-- ============ live pulse (events) ============
ALTER TABLE events ADD COLUMN description TEXT;
ALTER TABLE events ADD COLUMN ends_at TIMESTAMPTZ;
ALTER TABLE events ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE events ADD COLUMN hidden BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE events SET ends_at = starts_at + INTERVAL '3 hours' WHERE ends_at IS NULL;
ALTER TABLE events ALTER COLUMN ends_at SET NOT NULL;
CREATE INDEX idx_events_lat_lng ON events (lat, lng);
CREATE INDEX idx_events_organizer_created ON events (organizer_id, created_at);

-- people physically at the event (this is what verifies it)
CREATE TABLE event_checkins (
                                event_id   UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
                                user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                                lat        DOUBLE PRECISION NOT NULL,
                                lng        DOUBLE PRECISION NOT NULL,
                                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                                PRIMARY KEY (event_id, user_id)
);

-- "this isn't real"
CREATE TABLE event_reports (
                               event_id   UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
                               user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                               created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                               PRIMARY KEY (event_id, user_id)
);

-- ============ safety ============
CREATE TABLE blocks (
                        blocker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        blocked_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                        PRIMARY KEY (blocker_id, blocked_id)
);
CREATE INDEX idx_blocks_blocked ON blocks (blocked_id);

CREATE TABLE reports (
                         id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                         reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                         target_type VARCHAR(10) NOT NULL,       -- STORY | COMMENT | USER | EVENT | MESSAGE
                         target_id   UUID NOT NULL,
                         reason      VARCHAR(20) NOT NULL,
                         details     VARCHAR(500),
                         status      VARCHAR(10) NOT NULL DEFAULT 'OPEN',   -- OPEN | RESOLVED | DISMISSED
                         created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
                         UNIQUE (reporter_id, target_type, target_id)
);
CREATE INDEX idx_reports_status_created ON reports (status, created_at);

-- ============ direct messages ============
CREATE TABLE conversations (
                               id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                               user_low        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                               user_high       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                               status          VARCHAR(10) NOT NULL,   -- ACTIVE | PENDING (message request)
                               requested_by    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                               created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
                               last_message_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                               UNIQUE (user_low, user_high)
);
CREATE INDEX idx_conversations_high ON conversations (user_high, last_message_at DESC);
CREATE INDEX idx_conversations_low ON conversations (user_low, last_message_at DESC);

CREATE TABLE messages (
                          id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                          conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
                          sender_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                          body            TEXT NOT NULL,
                          media_url       VARCHAR(500),
                          created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
                          read_at         TIMESTAMPTZ
);
CREATE INDEX idx_messages_conv_created ON messages (conversation_id, created_at);
CREATE INDEX idx_messages_sender_created ON messages (sender_id, created_at);

-- ============ badges ============
INSERT INTO badges (name, description, rule) VALUES
                                                 ('First Wahala',         'Shared your first story',                                        'FIRST_STORY'),
                                                 ('Storyteller',          'Shared 10 stories',                                              'STORIES_10'),
                                                 ('Lifesaver',            '10 people said your story saved them from a mistake',            'HELPFUL_10'),
                                                 ('Street Guardian',      '100 people said your stories saved them',                        'HELPFUL_100'),
                                                 ('Conversation Starter', 'Left 25 comments',                                               'COMMENTS_25'),
                                                 ('Circle Builder',       'Started a circle',                                               'CIRCLE_FOUNDER'),
                                                 ('Event Scout',          'Confirmed 3 live events by being there',                         'CHECKINS_3'),
                                                 ('Verified Eyes',        'Posted 3 live events that other people confirmed',               'VERIFIED_EVENTS_3')
    ON CONFLICT (name) DO NOTHING;
