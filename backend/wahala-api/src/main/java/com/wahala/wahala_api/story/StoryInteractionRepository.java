package com.wahala.wahala_api.story;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.*;

/**
 * Counts and the one-row-per-user "Mistake saved me" and "save" actions.
 * Plain SQL on purpose: the inserts are idempotent (ON CONFLICT DO NOTHING),
 * so double taps and retries never create duplicates or errors.
 */
@Repository
public class StoryInteractionRepository {

    public static final String MISTAKE_SAVED_ME = "MISTAKE_SAVED_ME";

    private final JdbcClient jdbc;

    public StoryInteractionRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // ---- actions (return rows changed: 1 = something happened, 0 = no-op) ----

    public int addMistakeSavedMe(UUID storyId, UUID userId) {
        return jdbc.sql("""
                INSERT INTO reactions (story_id, user_id, type) VALUES (:s, :u, :t)
                ON CONFLICT (story_id, user_id, type) DO NOTHING
                """)
                .param("s", storyId).param("u", userId).param("t", MISTAKE_SAVED_ME).update();
    }

    public int removeMistakeSavedMe(UUID storyId, UUID userId) {
        return jdbc.sql("DELETE FROM reactions WHERE story_id = :s AND user_id = :u AND type = :t")
                .param("s", storyId).param("u", userId).param("t", MISTAKE_SAVED_ME).update();
    }

    public int addSave(UUID storyId, UUID userId) {
        return jdbc.sql("""
                INSERT INTO saved_lessons (user_id, story_id) VALUES (:u, :s)
                ON CONFLICT (user_id, story_id) DO NOTHING
                """)
                .param("s", storyId).param("u", userId).update();
    }

    public int removeSave(UUID storyId, UUID userId) {
        return jdbc.sql("DELETE FROM saved_lessons WHERE user_id = :u AND story_id = :s")
                .param("s", storyId).param("u", userId).update();
    }

    /** Raises or lowers the story author's helpful score (never below 0). */
    public void adjustAuthorHelpfulScore(UUID storyId, int delta) {
        jdbc.sql("""
                UPDATE users SET helpful_score = GREATEST(helpful_score + :d, 0)
                WHERE id = (SELECT user_id FROM stories WHERE id = :s)
                """)
                .param("d", delta).param("s", storyId).update();
    }

    // ---- counts for a page of stories ----

    public Map<UUID, Long> mistakeSavedMeCounts(Collection<UUID> storyIds) {
        return counts("SELECT story_id, COUNT(*) AS n FROM reactions "
                + "WHERE type = 'MISTAKE_SAVED_ME' AND story_id IN (:ids) GROUP BY story_id", storyIds);
    }

    public Map<UUID, Long> commentCounts(Collection<UUID> storyIds) {
        return counts("SELECT story_id, COUNT(*) AS n FROM comments "
                + "WHERE hidden = FALSE AND story_id IN (:ids) GROUP BY story_id", storyIds);
    }

    public Map<UUID, Long> saveCounts(Collection<UUID> storyIds) {
        return counts("SELECT story_id, COUNT(*) AS n FROM saved_lessons "
                + "WHERE story_id IN (:ids) GROUP BY story_id", storyIds);
    }

    // ---- what the signed-in viewer has already done ----

    public Set<UUID> mistakeSavedMeBy(UUID userId, Collection<UUID> storyIds) {
        return ids("SELECT story_id FROM reactions WHERE user_id = :u AND type = 'MISTAKE_SAVED_ME' "
                + "AND story_id IN (:ids)", userId, storyIds);
    }

    public Set<UUID> savedBy(UUID userId, Collection<UUID> storyIds) {
        return ids("SELECT story_id FROM saved_lessons WHERE user_id = :u AND story_id IN (:ids)",
                userId, storyIds);
    }

    // ---- saved list ----

    public List<UUID> savedStoryIds(UUID userId, int limit, int offset) {
        return jdbc.sql("SELECT story_id FROM saved_lessons WHERE user_id = :u "
                        + "ORDER BY saved_at DESC LIMIT :l OFFSET :o")
                .param("u", userId).param("l", limit).param("o", offset)
                .query((rs, i) -> rs.getObject("story_id", UUID.class)).list();
    }

    public long savedCountFor(UUID userId) {
        return jdbc.sql("SELECT COUNT(*) FROM saved_lessons WHERE user_id = :u")
                .param("u", userId).query(Long.class).single();
    }

    // ---- lookups used when posting ----

    public boolean isCircleMember(UUID userId, UUID circleId) {
        return jdbc.sql("SELECT EXISTS(SELECT 1 FROM circle_members WHERE user_id = :u AND circle_id = :c)")
                .param("u", userId).param("c", circleId).query(Boolean.class).single();
    }

    public boolean circleExists(UUID circleId) {
        return jdbc.sql("SELECT EXISTS(SELECT 1 FROM circles WHERE id = :c)")
                .param("c", circleId).query(Boolean.class).single();
    }

    public boolean eventVisible(UUID eventId) {
        return jdbc.sql("SELECT EXISTS(SELECT 1 FROM events WHERE id = :e AND hidden = FALSE)")
                .param("e", eventId).query(Boolean.class).single();
    }

    public long storiesPostedSince(UUID userId, int minutes) {
        return jdbc.sql("SELECT COUNT(*) FROM stories WHERE user_id = :u "
                        + "AND created_at > now() - make_interval(mins => :m)")
                .param("u", userId).param("m", minutes).query(Long.class).single();
    }

    public long commentsPostedSince(UUID userId, int minutes) {
        return jdbc.sql("SELECT COUNT(*) FROM comments WHERE user_id = :u "
                        + "AND created_at > now() - make_interval(mins => :m)")
                .param("u", userId).param("m", minutes).query(Long.class).single();
    }

    /** Hours since the account was created (new accounts get tighter limits). */
    public double accountAgeHours(UUID userId) {
        return jdbc.sql("SELECT EXTRACT(EPOCH FROM (now() - created_at)) / 3600 FROM users WHERE id = :u")
                .param("u", userId).query(Double.class).optional().orElse(0.0);
    }

    // ---- helpers ----

    private Map<UUID, Long> counts(String sql, Collection<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        Map<UUID, Long> out = new HashMap<>();
        jdbc.sql(sql).param("ids", ids).query((rs, i) -> {
            out.put(rs.getObject("story_id", UUID.class), rs.getLong("n"));
            return null;
        }).list();
        return out;
    }

    private Set<UUID> ids(String sql, UUID userId, Collection<UUID> ids) {
        if (ids.isEmpty()) return Set.of();
        return new HashSet<>(jdbc.sql(sql).param("u", userId).param("ids", ids)
                .query((rs, i) -> rs.getObject("story_id", UUID.class)).list());
    }
}
