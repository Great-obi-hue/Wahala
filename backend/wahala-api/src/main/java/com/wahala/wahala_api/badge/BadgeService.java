package com.wahala.wahala_api.badge;

import com.wahala.wahala_api.notification.NotificationService;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;

import static com.wahala.wahala_api.common.Sql.ts;
import static com.wahala.wahala_api.common.Sql.uuid;

/**
 * Badges are awarded by rules (the `rule` column in the badges table).
 * Call evaluate(userId) after anything that could earn one; it is cheap and safe to repeat.
 */
@Service
public class BadgeService {

    public record BadgeResponse(UUID id, String name, String description, Instant earnedAt) {}

    private final JdbcClient jdbc;
    private final NotificationService notifications;

    public BadgeService(JdbcClient jdbc, NotificationService notifications) {
        this.jdbc = jdbc;
        this.notifications = notifications;
    }

    /** Awards any badges the user now qualifies for. Returns the rule codes newly awarded. */
    public List<String> evaluate(UUID userId) {
        Map<String, Long> m = jdbc.sql("""
                SELECT
                  (SELECT COUNT(*) FROM stories WHERE user_id = :u) AS stories,
                  (SELECT COALESCE(helpful_score, 0) FROM users WHERE id = :u) AS helpful,
                  (SELECT COUNT(*) FROM comments WHERE user_id = :u) AS comments,
                  (SELECT COUNT(*) FROM circles WHERE created_by = :u) AS circles,
                  (SELECT COUNT(*) FROM event_checkins WHERE user_id = :u) AS checkins,
                  (SELECT COUNT(*) FROM events WHERE organizer_id = :u AND verified) AS verified_events
                """)
                .param("u", userId)
                .query((rs, i) -> {
                    Map<String, Long> row = new HashMap<>();
                    for (String c : List.of("stories", "helpful", "comments", "circles", "checkins", "verified_events")) {
                        row.put(c, rs.getLong(c));
                    }
                    return row;
                }).single();

        List<String> earnedRules = new ArrayList<>();
        if (m.get("stories") >= 1) earnedRules.add("FIRST_STORY");
        if (m.get("stories") >= 10) earnedRules.add("STORIES_10");
        if (m.get("helpful") >= 10) earnedRules.add("HELPFUL_10");
        if (m.get("helpful") >= 100) earnedRules.add("HELPFUL_100");
        if (m.get("comments") >= 25) earnedRules.add("COMMENTS_25");
        if (m.get("circles") >= 1) earnedRules.add("CIRCLE_FOUNDER");
        if (m.get("checkins") >= 3) earnedRules.add("CHECKINS_3");
        if (m.get("verified_events") >= 3) earnedRules.add("VERIFIED_EVENTS_3");

        List<String> fresh = new ArrayList<>();
        for (String rule : earnedRules) {
            int n = jdbc.sql("INSERT INTO user_badges (user_id, badge_id) "
                            + "SELECT :u, id FROM badges WHERE rule = :r ON CONFLICT DO NOTHING")
                    .param("u", userId).param("r", rule).update();
            if (n == 1) {
                fresh.add(rule);
                jdbc.sql("SELECT id, name FROM badges WHERE rule = :r").param("r", rule)
                        .query((rs, i) -> {
                            notifications.notify(userId, "BADGE", null, uuid(rs, "id"), rs.getString("name"));
                            return null;
                        }).list();
            }
        }
        return fresh;
    }

    public List<BadgeResponse> catalog() {
        return jdbc.sql("SELECT id, name, description FROM badges ORDER BY name")
                .query((rs, i) -> new BadgeResponse(uuid(rs, "id"), rs.getString("name"),
                        rs.getString("description"), null)).list();
    }

    public List<BadgeResponse> forUser(UUID userId) {
        return jdbc.sql("SELECT b.id, b.name, b.description, ub.earned_at FROM user_badges ub "
                        + "JOIN badges b ON b.id = ub.badge_id WHERE ub.user_id = :u ORDER BY ub.earned_at DESC")
                .param("u", userId)
                .query((rs, i) -> new BadgeResponse(uuid(rs, "id"), rs.getString("name"),
                        rs.getString("description"), ts(rs, "earned_at"))).list();
    }
}
