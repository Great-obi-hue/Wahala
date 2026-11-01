-- Replies: a comment can point at another comment (one level deep, enforced in code)
ALTER TABLE comments ADD COLUMN parent_id UUID REFERENCES comments(id) ON DELETE CASCADE;

CREATE INDEX idx_comments_story_created ON comments (story_id, created_at);
CREATE INDEX idx_comments_parent_id ON comments (parent_id);
CREATE INDEX idx_reactions_user_id ON reactions (user_id);
CREATE INDEX idx_saved_lessons_user_saved ON saved_lessons (user_id, saved_at DESC);
CREATE INDEX idx_stories_tag_created ON stories (lesson_tag, created_at DESC);