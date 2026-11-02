package com.wahala.wahala_api.suggestion;

import com.wahala.wahala_api.notification.NotificationService;
import com.wahala.wahala_api.story.Dtos.ActionResult;
import com.wahala.wahala_api.story.Dtos.Author;
import com.wahala.wahala_api.story.Dtos.PageResponse;
import com.wahala.wahala_api.user.User;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static com.wahala.wahala_api.common.Sql.*;

@Service
public class SuggestionService {

    private static final int MAX_PER_DAY = 5;

    public record SuggestionResponse(UUID id, String title, String details, String status, long votes,
                                     boolean votedByMe, Author author, Instant createdAt,
                                     boolean mine, boolean viewerIsAdmin) {}

    public record CreateRequest(@NotBlank @Size(min = 5, max = 120) String title,
                                @Size(max = 1000) String details) {}

    public record StatusRequest(@Pattern(regexp = "OPEN|PLANNED|DONE|DECLINED") String status) {}

    private static final String SELECT = """
            SELECT s.id, s.title, s.details, s.status, s.created_at, s.user_id AS owner,
                   """ + AUTHOR_COLS + """
                   ,
                   (SELECT COUNT(*) FROM suggestion_votes v WHERE v.suggestion_id = s.id) AS votes,
                   EXISTS(SELECT 1 FROM suggestion_votes v WHERE v.suggestion_id = s.id AND v.user_id = :me) AS voted
            FROM suggestions s JOIN users u ON u.id = s.user_id
            """;

    private final JdbcClient jdbc;
    private final NotificationService notifications;

    public SuggestionService(JdbcClient jdbc, NotificationService notifications) {
        this.jdbc = jdbc;
        this.notifications = notifications;
    }

    private boolean isAdmin(UUID userId) {
        return jdbc.sql("SELECT COALESCE((SELECT role = 'ADMIN' FROM users WHERE id = :id), FALSE)")
                .param("id", userId).query(Boolean.class).single();
    }

    @Transactional(readOnly = true)
    public PageResponse<SuggestionResponse> list(User me, String sort, String status, int page, int size) {
        int s = Math.min(Math.max(size, 1), 50);
        int p = Math.max(page, 0);
        String st = status == null ? "" : status.trim().toUpperCase();
        if (!st.isEmpty() && !List.of("OPEN", "PLANNED", "DONE", "DECLINED").contains(st)) st = "";
        String order = "new".equalsIgnoreCase(sort) ? "s.created_at DESC" : "votes DESC, s.created_at DESC";
        boolean admin = isAdmin(me.getId());
        List<SuggestionResponse> content = jdbc.sql(SELECT
                        + " WHERE s.hidden = FALSE AND ((:st = '' AND s.status <> 'DECLINED') OR s.status = :st)"
                        + " ORDER BY " + order + " LIMIT :l OFFSET :o")
                .param("me", me.getId()).param("st", st).param("l", s).param("o", p * s)
                .query((rs, i) -> map(rs, me.getId(), admin)).list();
        long total = jdbc.sql("SELECT COUNT(*) FROM suggestions s WHERE s.hidden = FALSE "
                        + "AND ((:st = '' AND s.status <> 'DECLINED') OR s.status = :st)")
                .param("st", st).query(Long.class).single();
        return new PageResponse<>(content, p, s, total, (long) (p + 1) * s >= total);
    }

    @Transactional
    public SuggestionResponse create(User me, CreateRequest req) {
        long today = jdbc.sql("SELECT COUNT(*) FROM suggestions WHERE user_id = :u AND created_at > now() - interval '24 hours'")
                .param("u", me.getId()).query(Long.class).single();
        if (today >= MAX_PER_DAY) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "You can share " + MAX_PER_DAY + " ideas a day. Try again tomorrow.");
        }
        UUID id = jdbc.sql("INSERT INTO suggestions (user_id, title, details) VALUES (:u, :t, :d) RETURNING id")
                .param("u", me.getId()).param("t", req.title().trim())
                .param("d", req.details() == null || req.details().isBlank() ? null : req.details().trim(), java.sql.Types.VARCHAR)
                .query(UUID.class).single();
        jdbc.sql("INSERT INTO suggestion_votes (suggestion_id, user_id) VALUES (:s, :u)")
                .param("s", id).param("u", me.getId()).update(); // you back your own idea
        return get(me, id);
    }

    @Transactional(readOnly = true)
    public SuggestionResponse get(User me, UUID id) {
        return jdbc.sql(SELECT + " WHERE s.id = :id AND s.hidden = FALSE")
                .param("me", me.getId()).param("id", id)
                .query((rs, i) -> map(rs, me.getId(), isAdmin(me.getId()))).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Idea not found"));
    }

    @Transactional
    public ActionResult vote(User me, UUID id, boolean on) {
        exists(id);
        if (on) {
            jdbc.sql("INSERT INTO suggestion_votes (suggestion_id, user_id) VALUES (:s, :u) ON CONFLICT DO NOTHING")
                    .param("s", id).param("u", me.getId()).update();
        } else {
            jdbc.sql("DELETE FROM suggestion_votes WHERE suggestion_id = :s AND user_id = :u")
                    .param("s", id).param("u", me.getId()).update();
        }
        long count = jdbc.sql("SELECT COUNT(*) FROM suggestion_votes WHERE suggestion_id = :s")
                .param("s", id).query(Long.class).single();
        return new ActionResult(on, count);
    }

    @Transactional
    public void delete(User me, UUID id) {
        boolean admin = isAdmin(me.getId());
        int n = jdbc.sql("DELETE FROM suggestions WHERE id = :id AND (user_id = :u OR :admin)")
                .param("id", id).param("u", me.getId()).param("admin", admin).update();
        if (n == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Idea not found");
    }

    /** Admin: mark an idea Planned / Done / Declined. The person who suggested it is told. */
    @Transactional
    public void setStatus(User admin, UUID id, String status) {
        var row = jdbc.sql("SELECT user_id, title FROM suggestions WHERE id = :id").param("id", id)
                .query((rs, i) -> new Object[]{uuid(rs, "user_id"), rs.getString("title")}).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Idea not found"));
        jdbc.sql("UPDATE suggestions SET status = :s WHERE id = :id").param("s", status).param("id", id).update();
        if (status.equals("PLANNED") || status.equals("DONE")) {
            String word = status.equals("PLANNED") ? "planned" : "live";
            notifications.notify((UUID) row[0], "SUGGESTION_UPDATE", admin.getId(), id,
                    "Your idea \"" + row[1] + "\" is now " + word + "!");
        }
    }

    private void exists(UUID id) {
        boolean ok = jdbc.sql("SELECT EXISTS(SELECT 1 FROM suggestions WHERE id = :id AND hidden = FALSE)")
                .param("id", id).query(Boolean.class).single();
        if (!ok) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Idea not found");
    }

    private SuggestionResponse map(java.sql.ResultSet rs, UUID me, boolean admin) throws java.sql.SQLException {
        return new SuggestionResponse(uuid(rs, "id"), rs.getString("title"), rs.getString("details"),
                rs.getString("status"), rs.getLong("votes"), rs.getBoolean("voted"), author(rs),
                ts(rs, "created_at"), me.equals(uuid(rs, "owner")), admin);
    }
}
