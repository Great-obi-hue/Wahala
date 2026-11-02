package com.wahala.wahala_api.chat;

import com.wahala.wahala_api.media.MediaPolicy;
import com.wahala.wahala_api.notification.NotificationService;
import com.wahala.wahala_api.story.Dtos.Author;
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
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

import static com.wahala.wahala_api.common.Sql.*;

/**
 * Direct messages without a follow system.
 *  - Sharing a circle with someone lets you message them straight away.
 *  - Otherwise the first message is a "request" (only if they allow messages from everyone);
 *    they accept by replying or pressing accept. Until then you can send just one.
 *  - Blocking works both ways and silences the conversation.
 */
@Service
public class ChatService {

    public record StartRequest(@NotNull UUID userId, @NotBlank @Size(max = 2000) String message) {}

    public record SendRequest(@NotBlank @Size(max = 2000) String body, @Size(max = 500) String mediaUrl) {}

    public record ConversationResponse(UUID id, Author other, String status, boolean requestedByMe,
                                       String lastMessage, Instant lastMessageAt, long unread) {}

    public record MessageResponse(UUID id, UUID senderId, String body, String mediaUrl,
                                  Instant createdAt, boolean mine, boolean read) {}

    private final JdbcClient jdbc;
    private final MediaPolicy media;
    private final NotificationService notifications;

    public ChatService(JdbcClient jdbc, MediaPolicy media, NotificationService notifications) {
        this.jdbc = jdbc;
        this.media = media;
        this.notifications = notifications;
    }

    // ---------- starting and sending ----------

    @Transactional
    public ConversationResponse start(User me, StartRequest req) {
        UUID other = req.userId();
        if (other.equals(me.getId())) throw bad("You can't message yourself");
        boolean exists = jdbc.sql("SELECT EXISTS(SELECT 1 FROM users WHERE id = :u AND suspended = FALSE)")
                .param("u", other).query(Boolean.class).single();
        if (!exists) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
        if (isBlocked(me.getId(), other)) throw forbidden("You can't message this person");

        UUID existing = findConversation(me.getId(), other);
        if (existing != null) {
            send(me, existing, new SendRequest(req.message(), null));
            return summary(existing, me.getId());
        }

        String status;
        if (sharesCircle(me.getId(), other)) {
            status = "ACTIVE";
        } else if ("EVERYONE".equals(dmPolicy(other))) {
            double ageHours = jdbc.sql("SELECT EXTRACT(EPOCH FROM (now() - created_at)) / 3600 FROM users WHERE id = :u")
                    .param("u", me.getId()).query(Double.class).optional().orElse(0.0);
            if (ageHours < 24) throw forbidden("New accounts can message people in their circles for the first day");
            status = "PENDING";
        } else {
            throw forbidden("This person only accepts messages from people in their circles");
        }
        rateLimit(me.getId());
        UUID[] pair = pair(me.getId(), other);
        UUID id = jdbc.sql("INSERT INTO conversations (user_low, user_high, status, requested_by) "
                        + "VALUES (:lo, :hi, :s, :r) RETURNING id")
                .param("lo", pair[0]).param("hi", pair[1]).param("s", status).param("r", me.getId())
                .query(UUID.class).single();
        insertMessage(id, me.getId(), req.message().trim(), null);
        if ("PENDING".equals(status)) {
            notifications.notify(other, "MESSAGE_REQUEST", me.getId(), id, req.message().trim());
        } else {
            notifications.pushMessage(other, me.getDisplayName(), id, req.message().trim());
        }
        return summary(id, me.getId());
    }

    @Transactional
    public MessageResponse send(User me, UUID conversationId, SendRequest req) {
        Conv c = load(conversationId, me.getId());
        UUID other = c.otherOf(me.getId());
        if (isBlocked(me.getId(), other)) throw forbidden("You can't message this person");
        if (req.mediaUrl() != null && !req.mediaUrl().isBlank()) media.requireAllowedUrl(req.mediaUrl());
        rateLimit(me.getId());

        if ("PENDING".equals(c.status())) {
            if (c.requestedBy().equals(me.getId())) {
                long sent = jdbc.sql("SELECT COUNT(*) FROM messages WHERE conversation_id = :c AND sender_id = :u")
                        .param("c", conversationId).param("u", me.getId()).query(Long.class).single();
                if (sent >= 1) throw forbidden("Wait for them to accept your message request");
            } else {
                // replying accepts the request
                jdbc.sql("UPDATE conversations SET status = 'ACTIVE' WHERE id = :c").param("c", conversationId).update();
            }
        }
        MessageResponse sent = insertMessage(conversationId, me.getId(), req.body().trim(),
                req.mediaUrl() == null || req.mediaUrl().isBlank() ? null : req.mediaUrl());
        boolean firstRequestMessage = "PENDING".equals(c.status()) && c.requestedBy().equals(me.getId());
        if (!firstRequestMessage) { // that one was already announced as a message request
            notifications.pushMessage(other, me.getDisplayName(), conversationId, req.body().trim());
        }
        return sent;
    }

    @Transactional
    public void accept(User me, UUID conversationId) {
        Conv c = load(conversationId, me.getId());
        if (c.requestedBy().equals(me.getId())) throw bad("Only the person who received the request can accept it");
        jdbc.sql("UPDATE conversations SET status = 'ACTIVE' WHERE id = :c").param("c", conversationId).update();
    }

    /** Decline a request or delete a chat (removes it for both people). */
    @Transactional
    public void delete(User me, UUID conversationId) {
        load(conversationId, me.getId());
        jdbc.sql("DELETE FROM conversations WHERE id = :c").param("c", conversationId).update();
    }

    // ---------- reading ----------

    /** box = inbox (active chats and requests I sent) | requests (requests I received) */
    @Transactional(readOnly = true)
    public List<ConversationResponse> list(User me, String box) {
        String cond = "requests".equalsIgnoreCase(box)
                ? "c.status = 'PENDING' AND c.requested_by <> :me"
                : "(c.status = 'ACTIVE' OR (c.status = 'PENDING' AND c.requested_by = :me))";
        return jdbc.sql("""
                SELECT c.id, c.status, c.requested_by, c.last_message_at, %s,
                  (SELECT body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_body,
                  (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.sender_id <> :me AND m.read_at IS NULL) AS unread
                FROM conversations c
                JOIN users u ON u.id = CASE WHEN c.user_low = :me THEN c.user_high ELSE c.user_low END
                WHERE (c.user_low = :me OR c.user_high = :me) AND %s
                  AND NOT EXISTS (SELECT 1 FROM blocks b WHERE
                        (b.blocker_id = :me AND b.blocked_id = u.id) OR (b.blocker_id = u.id AND b.blocked_id = :me))
                ORDER BY c.last_message_at DESC LIMIT 100
                """.formatted(AUTHOR_COLS, cond))
                .param("me", me.getId())
                .query((rs, i) -> new ConversationResponse(uuid(rs, "id"), author(rs), rs.getString("status"),
                        me.getId().equals(uuid(rs, "requested_by")), rs.getString("last_body"),
                        ts(rs, "last_message_at"), rs.getLong("unread"))).list();
    }

    /** Messages oldest to newest. No `after`: latest page. With `after`: only newer ones (for polling). */
    @Transactional
    public List<MessageResponse> messages(User me, UUID conversationId, Instant after, int limit) {
        load(conversationId, me.getId());
        int l = Math.min(Math.max(limit, 1), 100);
        List<MessageResponse> out;
        if (after == null) {
            out = new ArrayList<>(jdbc.sql("SELECT id, sender_id, body, media_url, created_at, read_at FROM messages "
                            + "WHERE conversation_id = :c ORDER BY created_at DESC LIMIT :l")
                    .param("c", conversationId).param("l", l)
                    .query((rs, i) -> mapMessage(rs, me.getId())).list());
            Collections.reverse(out);
        } else {
            out = jdbc.sql("SELECT id, sender_id, body, media_url, created_at, read_at FROM messages "
                            + "WHERE conversation_id = :c AND created_at > :a ORDER BY created_at ASC LIMIT :l")
                    .param("c", conversationId).param("a", odt(after)).param("l", l)
                    .query((rs, i) -> mapMessage(rs, me.getId())).list();
        }
        jdbc.sql("UPDATE messages SET read_at = now() WHERE conversation_id = :c AND sender_id <> :me AND read_at IS NULL")
                .param("c", conversationId).param("me", me.getId()).update();
        return out;
    }

    @Transactional(readOnly = true)
    public long unreadTotal(User me) {
        return jdbc.sql("""
                SELECT COUNT(*) FROM messages m JOIN conversations c ON c.id = m.conversation_id
                WHERE (c.user_low = :me OR c.user_high = :me) AND m.sender_id <> :me AND m.read_at IS NULL
                  AND (c.status = 'ACTIVE' OR c.requested_by <> :me)
                  AND NOT EXISTS (SELECT 1 FROM blocks b WHERE
                        (b.blocker_id = :me AND b.blocked_id = m.sender_id) OR (b.blocker_id = m.sender_id AND b.blocked_id = :me))
                """).param("me", me.getId()).query(Long.class).single();
    }

    // ---------- blocking ----------

    @Transactional
    public void block(User me, UUID target) {
        if (target.equals(me.getId())) throw bad("You can't block yourself");
        boolean exists = jdbc.sql("SELECT EXISTS(SELECT 1 FROM users WHERE id = :u)")
                .param("u", target).query(Boolean.class).single();
        if (!exists) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
        jdbc.sql("INSERT INTO blocks (blocker_id, blocked_id) VALUES (:a, :b) ON CONFLICT DO NOTHING")
                .param("a", me.getId()).param("b", target).update();
    }

    @Transactional
    public void unblock(User me, UUID target) {
        jdbc.sql("DELETE FROM blocks WHERE blocker_id = :a AND blocked_id = :b")
                .param("a", me.getId()).param("b", target).update();
    }

    @Transactional(readOnly = true)
    public List<Author> blocked(User me) {
        return jdbc.sql("SELECT " + AUTHOR_COLS + " FROM blocks b JOIN users u ON u.id = b.blocked_id "
                        + "WHERE b.blocker_id = :me ORDER BY b.created_at DESC")
                .param("me", me.getId()).query((rs, i) -> author(rs)).list();
    }

    // ---------- internals ----------

    private record Conv(UUID id, UUID low, UUID high, String status, UUID requestedBy) {
        UUID otherOf(UUID me) { return low.equals(me) ? high : low; }
    }

    private Conv load(UUID id, UUID me) {
        Conv c = jdbc.sql("SELECT id, user_low, user_high, status, requested_by FROM conversations WHERE id = :id")
                .param("id", id)
                .query((rs, i) -> new Conv(uuid(rs, "id"), uuid(rs, "user_low"), uuid(rs, "user_high"),
                        rs.getString("status"), uuid(rs, "requested_by"))).optional().orElse(null);
        // 404 (not 403) so strangers can't probe which conversation ids exist
        if (c == null || (!c.low().equals(me) && !c.high().equals(me))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation not found");
        }
        return c;
    }

    private UUID findConversation(UUID a, UUID b) {
        UUID[] p = pair(a, b);
        return jdbc.sql("SELECT id FROM conversations WHERE user_low = :lo AND user_high = :hi")
                .param("lo", p[0]).param("hi", p[1]).query(UUID.class).optional().orElse(null);
    }

    private ConversationResponse summary(UUID id, UUID me) {
        return jdbc.sql("""
                SELECT c.id, c.status, c.requested_by, c.last_message_at, %s,
                  (SELECT body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_body,
                  (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.sender_id <> :me AND m.read_at IS NULL) AS unread
                FROM conversations c
                JOIN users u ON u.id = CASE WHEN c.user_low = :me THEN c.user_high ELSE c.user_low END
                WHERE c.id = :id
                """.formatted(AUTHOR_COLS))
                .param("me", me).param("id", id)
                .query((rs, i) -> new ConversationResponse(uuid(rs, "id"), author(rs), rs.getString("status"),
                        me.equals(uuid(rs, "requested_by")), rs.getString("last_body"),
                        ts(rs, "last_message_at"), rs.getLong("unread"))).single();
    }

    private MessageResponse insertMessage(UUID conversationId, UUID sender, String body, String mediaUrl) {
        MessageResponse m = jdbc.sql("INSERT INTO messages (conversation_id, sender_id, body, media_url) "
                        + "VALUES (:c, :s, :b, :m) RETURNING id, sender_id, body, media_url, created_at, read_at")
                .param("c", conversationId).param("s", sender).param("b", body).param("m", mediaUrl)
                .query((rs, i) -> mapMessage(rs, sender)).single();
        jdbc.sql("UPDATE conversations SET last_message_at = now() WHERE id = :c")
                .param("c", conversationId).update();
        return m;
    }

    private static MessageResponse mapMessage(java.sql.ResultSet rs, UUID me) throws java.sql.SQLException {
        UUID sender = uuid(rs, "sender_id");
        return new MessageResponse(uuid(rs, "id"), sender, rs.getString("body"), rs.getString("media_url"),
                ts(rs, "created_at"), sender.equals(me), rs.getTimestamp("read_at") != null);
    }

    private boolean isBlocked(UUID a, UUID b) {
        return jdbc.sql("SELECT EXISTS(SELECT 1 FROM blocks WHERE (blocker_id = :a AND blocked_id = :b) "
                        + "OR (blocker_id = :b AND blocked_id = :a))")
                .param("a", a).param("b", b).query(Boolean.class).single();
    }

    private boolean sharesCircle(UUID a, UUID b) {
        return jdbc.sql("SELECT EXISTS(SELECT 1 FROM circle_members x JOIN circle_members y "
                        + "ON x.circle_id = y.circle_id WHERE x.user_id = :a AND y.user_id = :b)")
                .param("a", a).param("b", b).query(Boolean.class).single();
    }

    private String dmPolicy(UUID user) {
        return jdbc.sql("SELECT dm_policy FROM user_settings WHERE user_id = :u")
                .param("u", user).query(String.class).optional().orElse("CIRCLES");
    }

    private void rateLimit(UUID user) {
        long recent = jdbc.sql("SELECT COUNT(*) FROM messages WHERE sender_id = :u AND created_at > now() - interval '1 minute'")
                .param("u", user).query(Long.class).single();
        if (recent >= 30) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many messages, slow down");
    }

    /** Same order Postgres uses for uuid: compare the lowercase hex strings. */
    private static UUID[] pair(UUID a, UUID b) {
        return a.toString().compareTo(b.toString()) < 0 ? new UUID[]{a, b} : new UUID[]{b, a};
    }

    private static ResponseStatusException bad(String m) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, m);
    }

    private static ResponseStatusException forbidden(String m) {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, m);
    }
}
