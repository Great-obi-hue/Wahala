package com.wahala.wahala_api.notification;

import com.wahala.wahala_api.push.PushService;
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
    private final PushService push;

    public NotificationService(JdbcClient jdbc, PushService push) {
        this.jdbc = jdbc;
        this.push = push;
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
        int inserted = jdbc.sql("INSERT INTO notifications (user_id, type, actor_id, ref_id, preview) VALUES (:u, :t, :a, :r, :x) "
                        + "ON CONFLICT DO NOTHING")
                .param("u", userId).param("t", type).param("a", actorId).param("r", refId).param("x", snippet)
                .update();
        if (inserted > 0) pushFor(userId, type, actorId, refId, snippet); // also reach them outside the app
    }

    /** A chat message: pushed to the phone, but not stored in the bell (chats have their own unread count). */
    public void pushMessage(UUID toUser, String fromName, UUID conversationId, String body) {
        boolean on = jdbc.sql("SELECT COALESCE((SELECT notify_messages FROM user_settings WHERE user_id = :u), TRUE)")
                .param("u", toUser).query(Boolean.class).single();
        if (!on) return;
        String b = body == null ? "" : (body.length() > 100 ? body.substring(0, 97) + "..." : body);
        push.send(toUser, fromName, b, "/chat/" + conversationId);
    }

    private void pushFor(UUID userId, String type, UUID actorId, UUID refId, String snippet) {
        String who = actorId == null ? "Someone"
                : jdbc.sql("SELECT display_name FROM users WHERE id = :a").param("a", actorId)
                .query(String.class).optional().orElse("Someone");
        String title;
        String path;
        switch (type) {
            case "COMMENT" -> { title = who + " commented on your story"; path = "/story/" + refId; }
            case "REPLY" -> { title = who + " replied to your comment"; path = "/story/" + refId; }
            case "MISTAKE_SAVED_ME" -> { title = who + " says your story saved them from a mistake"; path = "/story/" + refId; }
            case "MESSAGE_REQUEST" -> { title = who + " sent you a message request"; path = "/chat"; }
            case "EVENT_VERIFIED" -> { title = "Your event is now verified"; path = "/events/" + refId; }
            case "BADGE" -> { title = "You earned a badge"; path = "/me"; }
            default -> { title = "Wahala"; path = "/notifications"; }
        }
        push.send(userId, title, snippet, path);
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
