package com.wahala.wahala_api.notification;

import com.wahala.wahala_api.story.Dtos.Author;
import com.wahala.wahala_api.user.User;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static com.wahala.wahala_api.common.Sql.*;

/** The bell. Writes a row when something happens to you; respects your notification settings. */
@Service
public class NotificationService {

    public record NotificationResponse(UUID id, String type, Author actor, UUID refId,
                                       String text, Instant createdAt, boolean read) {}

    private final JdbcClient jdbc;

    public NotificationService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** actorId may be null (e.g. a badge). Never notifies you about your own actions. */
    public void notify(UUID userId, String type, UUID actorId, UUID refId, String text) {
        if (userId == null || userId.equals(actorId)) return;
        String column = switch (type) {
            case "COMMENT", "REPLY" -> "notify_comments";
            case "MESSAGE_REQUEST" -> "notify_messages";
            case "EVENT_VERIFIED" -> "notify_events";
            default -> null;   // always on
        };
        if (column != null) {
            boolean on = jdbc.sql("SELECT COALESCE((SELECT " + column + " FROM user_settings WHERE user_id = :u), TRUE)")
                    .param("u", userId).query(Boolean.class).single();
            if (!on) return;
        }
        String snippet = text == null ? null : (text.length() > 120 ? text.substring(0, 117) + "..." : text);
        // the unique index on MISTAKE_SAVED_ME means toggling the button never spams the author
        jdbc.sql("INSERT INTO notifications (user_id, type, actor_id, ref_id, preview) VALUES (:u, :t, :a, :r, :x) "
                        + "ON CONFLICT DO NOTHING")
                .param("u", userId).param("t", type).param("a", actorId).param("r", refId).param("x", snippet)
                .update();
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> list(User me, int limit) {
        return jdbc.sql("SELECT n.id, n.type, n.ref_id, n.preview, n.created_at, n.read_at, "
                        + "u.id AS u_id, u.display_name AS u_name, u.avatar_url AS u_avatar, u.city AS u_city "
                        + "FROM notifications n LEFT JOIN users u ON u.id = n.actor_id "
                        + "WHERE n.user_id = :me ORDER BY n.created_at DESC LIMIT :l")
                .param("me", me.getId()).param("l", Math.min(Math.max(limit, 1), 100))
                .query((rs, i) -> new NotificationResponse(uuid(rs, "id"), rs.getString("type"),
                        rs.getObject("u_id") == null ? null : author(rs), uuid(rs, "ref_id"),
                        rs.getString("preview"), ts(rs, "created_at"), rs.getTimestamp("read_at") != null))
                .list();
    }

    @Transactional(readOnly = true)
    public long unreadCount(User me) {
        return jdbc.sql("SELECT COUNT(*) FROM notifications WHERE user_id = :me AND read_at IS NULL")
                .param("me", me.getId()).query(Long.class).single();
    }

    @Transactional
    public void markRead(User me, UUID id) {
        jdbc.sql("UPDATE notifications SET read_at = now() WHERE id = :id AND user_id = :me AND read_at IS NULL")
                .param("id", id).param("me", me.getId()).update();
    }

    @Transactional
    public void markAllRead(User me) {
        jdbc.sql("UPDATE notifications SET read_at = now() WHERE user_id = :me AND read_at IS NULL")
                .param("me", me.getId()).update();
    }
}
