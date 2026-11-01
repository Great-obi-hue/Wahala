package com.wahala.wahala_api.circle;

import com.wahala.wahala_api.badge.BadgeService;
import com.wahala.wahala_api.story.Dtos.Author;
import com.wahala.wahala_api.story.Dtos.PageResponse;
import com.wahala.wahala_api.user.User;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static com.wahala.wahala_api.common.Sql.*;

@Service
public class CircleService {

    public record CircleResponse(UUID id, String name, String topic, String description,
                                 long memberCount, boolean joined, String myRole) {}

    public record MemberResponse(Author user, String role) {}

    public record CreateCircleRequest(
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(min = 3, max = 60) String name,
            @jakarta.validation.constraints.Size(max = 100) String topic,
            @jakarta.validation.constraints.Size(max = 500) String description) {}

    private static final String SELECT = """
            SELECT c.id, c.name, c.topic, c.description,
                   (SELECT COUNT(*) FROM circle_members m WHERE m.circle_id = c.id) AS members,
                   (SELECT m.role FROM circle_members m WHERE m.circle_id = c.id AND m.user_id = :v) AS my_role
            FROM circles c
            """;

    private final JdbcClient jdbc;
    private final BadgeService badges;

    public CircleService(JdbcClient jdbc, BadgeService badges) {
        this.jdbc = jdbc;
        this.badges = badges;
    }

    @Transactional(readOnly = true)
    public PageResponse<CircleResponse> list(String q, int page, int size, Optional<UUID> viewer) {
        int s = Math.min(Math.max(size, 1), 50);
        int p = Math.max(page, 0);
        String text = q == null ? "" : q.trim();
        String pat = "%" + text.replace("%", "").replace("_", "") + "%";
        UUID v = viewer.orElse(NOBODY);
        List<CircleResponse> content = jdbc.sql(SELECT
                        + " WHERE (:q = '' OR c.name ILIKE :pat OR c.topic ILIKE :pat)"
                        + " ORDER BY members DESC, c.name LIMIT :l OFFSET :o")
                .param("v", v).param("q", text).param("pat", pat).param("l", s).param("o", p * s)
                .query((rs, i) -> map(rs)).list();
        long total = jdbc.sql("SELECT COUNT(*) FROM circles c WHERE (:q = '' OR c.name ILIKE :pat OR c.topic ILIKE :pat)")
                .param("q", text).param("pat", pat).query(Long.class).single();
        return new PageResponse<>(content, p, s, total, (long) (p + 1) * s >= total);
    }

    @Transactional(readOnly = true)
    public CircleResponse get(UUID id, Optional<UUID> viewer) {
        return jdbc.sql(SELECT + " WHERE c.id = :id")
                .param("v", viewer.orElse(NOBODY)).param("id", id)
                .query((rs, i) -> map(rs)).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Circle not found"));
    }

    @Transactional
    public CircleResponse create(User me, CreateCircleRequest req) {
        long mine = jdbc.sql("SELECT COUNT(*) FROM circles WHERE created_by = :u")
                .param("u", me.getId()).query(Long.class).single();
        if (mine >= 5) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "You can create up to 5 circles");
        }
        UUID id;
        try {
            id = jdbc.sql("INSERT INTO circles (name, topic, description, created_by) "
                            + "VALUES (:n, :t, :d, :u) RETURNING id")
                    .param("n", req.name().trim()).param("t", req.topic()).param("d", req.description())
                    .param("u", me.getId()).query(UUID.class).single();
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A circle with that name already exists");
        }
        jdbc.sql("INSERT INTO circle_members (user_id, circle_id, role) VALUES (:u, :c, 'OWNER')")
                .param("u", me.getId()).param("c", id).update();
        badges.evaluate(me.getId());
        return get(id, Optional.of(me.getId()));
    }

    @Transactional
    public void join(UUID circleId, User me) {
        ensureExists(circleId);
        jdbc.sql("INSERT INTO circle_members (user_id, circle_id, role) VALUES (:u, :c, 'MEMBER') "
                        + "ON CONFLICT DO NOTHING")
                .param("u", me.getId()).param("c", circleId).update();
    }

    @Transactional
    public void leave(UUID circleId, User me) {
        String role = jdbc.sql("SELECT role FROM circle_members WHERE user_id = :u AND circle_id = :c")
                .param("u", me.getId()).param("c", circleId).query(String.class).optional().orElse(null);
        if ("OWNER".equals(role)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Owners can't leave their circle. Delete it instead.");
        }
        jdbc.sql("DELETE FROM circle_members WHERE user_id = :u AND circle_id = :c")
                .param("u", me.getId()).param("c", circleId).update();
    }

    @Transactional
    public void delete(UUID circleId, User me) {
        String role = jdbc.sql("SELECT role FROM circle_members WHERE user_id = :u AND circle_id = :c")
                .param("u", me.getId()).param("c", circleId).query(String.class).optional().orElse(null);
        if (!"OWNER".equals(role)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the owner can delete a circle");
        }
        jdbc.sql("DELETE FROM circles WHERE id = :c").param("c", circleId).update();
    }

    @Transactional(readOnly = true)
    public List<MemberResponse> members(UUID circleId, int limit) {
        ensureExists(circleId);
        return jdbc.sql("SELECT " + AUTHOR_COLS + ", m.role FROM circle_members m JOIN users u ON u.id = m.user_id "
                        + "WHERE m.circle_id = :c ORDER BY (m.role = 'OWNER') DESC, m.joined_at LIMIT :l")
                .param("c", circleId).param("l", Math.min(Math.max(limit, 1), 100))
                .query((rs, i) -> new MemberResponse(author(rs), rs.getString("role"))).list();
    }

    private void ensureExists(UUID circleId) {
        boolean ok = jdbc.sql("SELECT EXISTS(SELECT 1 FROM circles WHERE id = :c)")
                .param("c", circleId).query(Boolean.class).single();
        if (!ok) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Circle not found");
    }

    private static CircleResponse map(java.sql.ResultSet rs) throws java.sql.SQLException {
        String role = rs.getString("my_role");
        return new CircleResponse(uuid(rs, "id"), rs.getString("name"), rs.getString("topic"),
                rs.getString("description"), rs.getLong("members"), role != null, role);
    }
}
