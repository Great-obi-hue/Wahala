package com.wahala.wahala_api.moderation;

import com.wahala.wahala_api.user.User;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static com.wahala.wahala_api.common.Sql.*;

@Service
public class ModerationService {

    /** Different people who must report a story or comment before it is hidden automatically. */
    static final int AUTO_HIDE_AFTER = 3;

    static final Set<String> TARGETS = Set.of("STORY", "COMMENT", "USER", "EVENT", "MESSAGE");
    static final Set<String> REASONS = Set.of("SPAM", "SCAM", "HARASSMENT", "SEXUAL", "VIOLENCE", "FALSE_INFO", "OTHER");

    public record ReportRequest(@NotBlank String targetType, @NotNull UUID targetId,
                                @NotBlank String reason, @Size(max = 500) String details) {}

    public record ReportResponse(UUID id, String targetType, UUID targetId, String reason, String details,
                                 String status, Instant createdAt, UUID reporterId, long reportsOnTarget,
                                 String preview) {}

    public record ResolveRequest(boolean takeDown, boolean suspendUser) {}

    private final JdbcClient jdbc;

    public ModerationService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public void report(User me, ReportRequest req) {
        String type = req.targetType().toUpperCase();
        String reason = req.reason().toUpperCase();
        if (!TARGETS.contains(type)) throw bad("targetType must be one of " + TARGETS);
        if (!REASONS.contains(reason)) throw bad("reason must be one of " + REASONS);
        long today = jdbc.sql("SELECT COUNT(*) FROM reports WHERE reporter_id = :u AND created_at > now() - interval '1 day'")
                .param("u", me.getId()).query(Long.class).single();
        if (today >= 30) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many reports today");
        jdbc.sql("INSERT INTO reports (reporter_id, target_type, target_id, reason, details) "
                        + "VALUES (:r, :t, :i, :why, :d) ON CONFLICT DO NOTHING")
                .param("r", me.getId()).param("t", type).param("i", req.targetId())
                .param("why", reason).param("d", req.details()).update();

        // Several different people reporting the same story/comment hides it until an admin decides.
        if (type.equals("STORY") || type.equals("COMMENT")) {
            long reporters = jdbc.sql("SELECT COUNT(DISTINCT reporter_id) FROM reports "
                            + "WHERE target_type = :t AND target_id = :i")
                    .param("t", type).param("i", req.targetId()).query(Long.class).single();
            if (reporters >= AUTO_HIDE_AFTER) setHidden(type, req.targetId(), true);
        }
    }

    private void setHidden(String type, UUID id, boolean hidden) {
        String table = type.equals("STORY") ? "stories" : "comments";
        jdbc.sql("UPDATE " + table + " SET hidden = :h WHERE id = :id").param("h", hidden).param("id", id).update();
    }

    @Transactional
    public List<ReportResponse> open(String status, int limit) {
        String st = (status == null || status.isBlank()) ? "OPEN" : status.toUpperCase();
        if (st.equals("OPEN")) clearOrphans();
        return jdbc.sql("""
                SELECT r.id, r.target_type, r.target_id, r.reason, r.details, r.status, r.created_at, r.reporter_id,
                  (SELECT COUNT(*) FROM reports x WHERE x.target_type = r.target_type AND x.target_id = r.target_id) AS n,
                  CASE r.target_type
                    WHEN 'STORY' THEN (SELECT body FROM stories WHERE id = r.target_id)
                    WHEN 'COMMENT' THEN (SELECT body FROM comments WHERE id = r.target_id)
                    WHEN 'MESSAGE' THEN (SELECT body FROM messages WHERE id = r.target_id)
                    WHEN 'EVENT' THEN (SELECT title FROM events WHERE id = r.target_id)
                    WHEN 'USER' THEN (SELECT display_name FROM users WHERE id = r.target_id)
                  END AS preview
                FROM reports r WHERE r.status = :s ORDER BY n DESC, r.created_at LIMIT :l
                """).param("s", st).param("l", Math.min(Math.max(limit, 1), 200))
                .query((rs, i) -> new ReportResponse(uuid(rs, "id"), rs.getString("target_type"),
                        uuid(rs, "target_id"), rs.getString("reason"), rs.getString("details"),
                        rs.getString("status"), ts(rs, "created_at"), uuid(rs, "reporter_id"),
                        rs.getLong("n"), rs.getString("preview"))).list();
    }

    /** Open reports whose story, comment, message, event or user was deleted since are closed automatically. */
    private void clearOrphans() {
        jdbc.sql("""
                UPDATE reports r SET status = 'DISMISSED'
                WHERE r.status = 'OPEN' AND NOT EXISTS (
                  SELECT 1 FROM (
                    SELECT 'STORY' AS t, id FROM stories
                    UNION ALL SELECT 'COMMENT', id FROM comments
                    UNION ALL SELECT 'MESSAGE', id FROM messages
                    UNION ALL SELECT 'EVENT', id FROM events
                    UNION ALL SELECT 'USER', id FROM users
                  ) x WHERE x.t = r.target_type AND x.id = r.target_id)
                """).update();
    }

    /** Closes every open report on the same thing. takeDown removes it; suspendUser also suspends its author. */
    @Transactional
    public void resolve(UUID reportId, ResolveRequest req) {
        var row = jdbc.sql("SELECT target_type, target_id FROM reports WHERE id = :id").param("id", reportId)
                .query((rs, i) -> new String[]{rs.getString("target_type"), rs.getString("target_id")})
                .optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found"));
        String type = row[0];
        UUID target = UUID.fromString(row[1]);

        if (req.suspendUser()) {
            UUID owner = ownerOf(type, target);
            if (owner != null) {
                jdbc.sql("UPDATE users SET suspended = TRUE WHERE id = :u AND role <> 'ADMIN'")
                        .param("u", owner).update();
            }
        }
        if (req.takeDown()) {
            switch (type) {
                case "STORY" -> jdbc.sql("DELETE FROM stories WHERE id = :t").param("t", target).update();
                case "COMMENT" -> jdbc.sql("DELETE FROM comments WHERE id = :t").param("t", target).update();
                case "MESSAGE" -> jdbc.sql("DELETE FROM messages WHERE id = :t").param("t", target).update();
                case "EVENT" -> jdbc.sql("UPDATE events SET hidden = TRUE WHERE id = :t").param("t", target).update();
                default -> { /* USER: use suspendUser */ }
            }
        }
        if (!req.takeDown() && (type.equals("STORY") || type.equals("COMMENT"))) {
            setHidden(type, target, false);   // admin dismissed the reports: bring it back
        }
        jdbc.sql("UPDATE reports SET status = :s WHERE target_type = :t AND target_id = :i AND status = 'OPEN'")
                .param("s", (req.takeDown() || req.suspendUser()) ? "RESOLVED" : "DISMISSED")
                .param("t", type).param("i", target).update();
    }

    @Transactional
    public void setSuspended(UUID userId, boolean suspended) {
        jdbc.sql("UPDATE users SET suspended = :s WHERE id = :u AND role <> 'ADMIN'")
                .param("s", suspended).param("u", userId).update();
    }

    private UUID ownerOf(String type, UUID target) {
        String sql = switch (type) {
            case "STORY" -> "SELECT user_id FROM stories WHERE id = :t";
            case "COMMENT" -> "SELECT user_id FROM comments WHERE id = :t";
            case "MESSAGE" -> "SELECT sender_id FROM messages WHERE id = :t";
            case "EVENT" -> "SELECT organizer_id FROM events WHERE id = :t";
            default -> "SELECT id FROM users WHERE id = :t";
        };
        return jdbc.sql(sql).param("t", target).query(UUID.class).optional().orElse(null);
    }

    private static ResponseStatusException bad(String m) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, m);
    }
}
