CREATE TABLE circles (
                         id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                         name VARCHAR(100) NOT NULL UNIQUE,
                         topic VARCHAR(100),
                         description TEXT
);

CREATE TABLE circle_members (
                                user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                                circle_id UUID NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
                                role VARCHAR(20) NOT NULL DEFAULT 'MEMBER',
                                joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                                PRIMARY KEY (user_id, circle_id)
);

CREATE TABLE events (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        organizer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        title VARCHAR(200) NOT NULL,
                        place_name VARCHAR(200),
                        lat DOUBLE PRECISION,
                        lng DOUBLE PRECISION,
                        starts_at TIMESTAMPTZ NOT NULL,
                        verified BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_events_starts_at ON events (starts_at);

CREATE TABLE stories (
                         id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                         user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                         circle_id UUID REFERENCES circles(id) ON DELETE SET NULL,
                         event_id UUID REFERENCES events(id) ON DELETE SET NULL,
                         body TEXT NOT NULL,
                         media_url VARCHAR(500),
                         lesson_tag VARCHAR(50),
                         lat DOUBLE PRECISION,
                         lng DOUBLE PRECISION,
                         created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_stories_created_at ON stories (created_at DESC);
CREATE INDEX idx_stories_lesson_tag ON stories (lesson_tag);
CREATE INDEX idx_stories_user_id ON stories (user_id);

CREATE TABLE comments (
                          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                          story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
                          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                          body TEXT NOT NULL,
                          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE reactions (
                           id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                           story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
                           user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                           type VARCHAR(30) NOT NULL,
                           UNIQUE (story_id, user_id, type)
);

CREATE TABLE saved_lessons (
                               user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                               story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
                               saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                               PRIMARY KEY (user_id, story_id)
);

CREATE INDEX idx_comments_story_id ON comments (story_id);
CREATE INDEX idx_reactions_story_id ON reactions (story_id);

CREATE TABLE badges (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        name VARCHAR(100) NOT NULL UNIQUE,
                        description VARCHAR(300),
                        rule VARCHAR(300)
);

CREATE TABLE user_badges (
                             user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                             badge_id UUID NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
                             earned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                             PRIMARY KEY (user_id, badge_id)
);