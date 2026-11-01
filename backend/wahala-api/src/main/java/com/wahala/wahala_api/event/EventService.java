package com.wahala.wahala_api.event;

import com.wahala.wahala_api.badge.BadgeService;
import com.wahala.wahala_api.notification.NotificationService;
import com.wahala.wahala_api.story.Dtos.Author;
import com.wahala.wahala_api.user.User;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static com.wahala.wahala_api.common.Sql.*;

/**
 * Live pulse. Anyone can post an event; it is only trusted ("verified") once enough
 * different people have checked in while physically standing at it.
 */
@Service
public class EventService {

    /** Different people (not the organizer) who must check in before an event is marked verified. */
    public static final int VERIFY_THRESHOLD = 3;
    /** How close, in km, a person must be to check in. */
    public static final double CHECKIN_RADIUS_KM = 0.3;
    /** Rough box around Nigeria; blocks obviously fake pins. */
    private static final double MIN_LAT = 4.0, MAX_LAT = 14.0, MIN_LNG = 2.5, MAX_LNG = 15.0;

    public record CreateEventRequest(
            @NotBlank @Size(min = 3, max = 200) String title,
            @Size(max = 1000) String description,
            @Size(max = 200) String placeName,
            @NotNull Double lat,
            @NotNull Double lng,
            @NotNull Instant startsAt,
            Instant endsAt) {}

    public record CheckinRequest(@NotNull Double lat, @NotNull Double lng) {}

    public record EventResponse(UUID id, String title, String description, String placeName,
                                double lat, double lng, Instant startsAt, Instant endsAt,
                                boolean verified, boolean live, long confirmations,
                                boolean checkedInByMe, Double distanceKm, Author organizer) {}

    public record CheckinResult(long confirmations, boolean verified) {}

    private static final String SELECT_COLS = """
            e.id, e.title, e.description, e.place_name, e.lat, e.lng, e.starts_at, e.ends_at, e.verified,
            (e.starts_at <= now() AND e.ends_at >= now()) AS live,
            (SELECT COUNT(*) FROM event_checkins c WHERE c.event_id = e.id AND c.user_id <> e.organizer_id) AS confirmations,
            EXISTS(SELECT 1 FROM event_checkins c WHERE c.event_id = e.id AND c.user_id = :v) AS mine,
            """;

    private static final String DIST = "6371 * 2 * asin(LEAST(1.0, sqrt(power(sin(radians(e.lat - :lat) / 2), 2) + "
            + "cos(radians(:lat)) * cos(radians(e.lat)) * power(sin(radians(e.lng - :lng) / 2), 2))))";

    private final JdbcClient jdbc;
    private final BadgeService badges;
    private final NotificationService notifications;

    public EventService(JdbcClient jdbc, BadgeService badges, NotificationService notifications) {
        this.jdbc = jdbc;
        this.badges = badges;
        this.notifications = notifications;
    }

    @Transactional
    public EventResponse create(User me, CreateEventRequest req) {
        validatePoint(req.lat(), req.lng());
        Instant now = Instant.now();
        if (req.startsAt().isBefore(now.minus(Duration.ofHours(6))) || req.startsAt().isAfter(now.plus(Duration.ofDays(14)))) {
            throw bad("Start time must be within the next 14 days");
        }
        Instant ends = req.endsAt() != null ? req.endsAt() : req.startsAt().plus(Duration.ofHours(3));
        if (!ends.isAfter(req.startsAt()) || ends.isAfter(req.startsAt().plus(Duration.ofHours(24)))) {
            throw bad("An event can last up to 24 hours");
        }
        long today = jdbc.sql("SELECT COUNT(*) FROM events WHERE organizer_id = :u AND created_at > now() - interval '1 day'")
                .param("u", me.getId()).query(Long.class).single();
        if (today >= 5) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "You can post 5 events a day");

        UUID id = jdbc.sql("INSERT INTO events (organizer_id, title, description, place_name, lat, lng, starts_at, ends_at) "
                        + "VALUES (:o, :t, :d, :p, :lat, :lng, :s, :e) RETURNING id")
                .param("o", me.getId()).param("t", req.title().trim()).param("d", req.description())
                .param("p", req.placeName()).param("lat", req.lat()).param("lng", req.lng())
                .param("s", odt(req.startsAt())).param("e", odt(ends))
                .query(UUID.class).single();
        return get(id, Optional.of(me.getId()), null, null);
    }

    @Transactional(readOnly = true)
    public EventResponse get(UUID id, Optional<UUID> viewer, Double lat, Double lng) {
        boolean withDist = lat != null && lng != null;
        String sql = "SELECT " + SELECT_COLS + (withDist ? DIST : "CAST(NULL AS double precision)") + " AS dist, "
                + AUTHOR_COLS + " FROM events e JOIN users u ON u.id = e.organizer_id "
                + "WHERE e.id = :id AND e.hidden = FALSE";
        var spec = jdbc.sql(sql).param("v", viewer.orElse(NOBODY)).param("id", id);
        if (withDist) spec = spec.param("lat", lat).param("lng", lng);
        return spec.query((rs, i) -> map(rs)).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found"));
    }

    /** status: live | upcoming | all */
    @Transactional(readOnly = true)
    public List<EventResponse> nearby(double lat, double lng, double radiusKm, String status,
                                      int limit, Optional<UUID> viewer) {
        validatePoint(lat, lng);
        double r = Math.min(Math.max(radiusKm, 0.5), 50);
        double dLat = r / 111.0;
        double dLng = r / (111.0 * Math.max(0.2, Math.cos(Math.toRadians(lat))));
        String filter = switch (status == null ? "all" : status.toLowerCase()) {
            case "live" -> " AND e.starts_at <= now() AND e.ends_at >= now()";
            case "upcoming" -> " AND e.starts_at > now()";
            default -> " AND e.ends_at >= now()";
        };
        String sql = "SELECT * FROM (SELECT " + SELECT_COLS + DIST + " AS dist, " + AUTHOR_COLS
                + " FROM events e JOIN users u ON u.id = e.organizer_id"
                + " WHERE e.hidden = FALSE AND e.lat BETWEEN :minLat AND :maxLat AND e.lng BETWEEN :minLng AND :maxLng"
                + filter + ") t WHERE dist <= :r ORDER BY NOT live, starts_at LIMIT :l";
        return jdbc.sql(sql).param("v", viewer.orElse(NOBODY)).param("lat", lat).param("lng", lng)
                .param("minLat", lat - dLat).param("maxLat", lat + dLat)
                .param("minLng", lng - dLng).param("maxLng", lng + dLng)
                .param("r", r).param("l", Math.min(Math.max(limit, 1), 100))
                .query((rs, i) -> map(rs)).list();
    }

    /** "I'm here." Only counts if the event is on and the phone is within 300 m of it. */
    @Transactional
    public CheckinResult checkin(UUID eventId, User me, CheckinRequest req) {
        validatePoint(req.lat(), req.lng());
        record Row(UUID organizer, double lat, double lng, boolean open, boolean verified) {}
        Row e = jdbc.sql("SELECT organizer_id, lat, lng, verified, "
                        + "(now() >= starts_at - interval '30 minutes' AND now() <= ends_at) AS open "
                        + "FROM events WHERE id = :id AND hidden = FALSE")
                .param("id", eventId)
                .query((rs, i) -> new Row(uuid(rs, "organizer_id"), rs.getDouble("lat"), rs.getDouble("lng"),
                        rs.getBoolean("open"), rs.getBoolean("verified"))).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found"));
        if (!e.open()) throw bad("This event isn't on right now");
        if (haversineKm(e.lat(), e.lng(), req.lat(), req.lng()) > CHECKIN_RADIUS_KM) {
            throw bad("You need to be at the event to check in");
        }
        jdbc.sql("INSERT INTO event_checkins (event_id, user_id, lat, lng) VALUES (:e, :u, :lat, :lng) "
                        + "ON CONFLICT DO NOTHING")
                .param("e", eventId).param("u", me.getId()).param("lat", req.lat()).param("lng", req.lng()).update();

        long confirmations = jdbc.sql("SELECT COUNT(*) FROM event_checkins WHERE event_id = :e AND user_id <> :o")
                .param("e", eventId).param("o", e.organizer()).query(Long.class).single();
        boolean verified = e.verified();
        if (!verified && confirmations >= VERIFY_THRESHOLD) {
            jdbc.sql("UPDATE events SET verified = TRUE WHERE id = :e").param("e", eventId).update();
            verified = true;
            notifications.notify(e.organizer(), "EVENT_VERIFIED", null, eventId, "Your event is now verified");
            badges.evaluate(e.organizer());
        }
        badges.evaluate(me.getId());
        return new CheckinResult(confirmations, verified);
    }

    /** "This isn't real." Enough reports (and more than confirmations) hides the event. */
    @Transactional
    public void report(UUID eventId, User me) {
        boolean exists = jdbc.sql("SELECT EXISTS(SELECT 1 FROM events WHERE id = :e)")
                .param("e", eventId).query(Boolean.class).single();
        if (!exists) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found");
        jdbc.sql("INSERT INTO event_reports (event_id, user_id) VALUES (:e, :u) ON CONFLICT DO NOTHING")
                .param("e", eventId).param("u", me.getId()).update();
        jdbc.sql("""
                UPDATE events SET hidden = TRUE WHERE id = :e AND verified = FALSE
                  AND (SELECT COUNT(*) FROM event_reports WHERE event_id = :e) >= 3
                  AND (SELECT COUNT(*) FROM event_reports WHERE event_id = :e)
                      > (SELECT COUNT(*) FROM event_checkins WHERE event_id = :e)
                """).param("e", eventId).update();
    }

    @Transactional
    public void delete(UUID eventId, User me) {
        int n = jdbc.sql("DELETE FROM events WHERE id = :e AND organizer_id = :u")
                .param("e", eventId).param("u", me.getId()).update();
        if (n == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found, or not yours");
    }

    // ---- admin ----

    @Transactional
    public void adminVerify(UUID eventId) {
        jdbc.sql("UPDATE events SET verified = TRUE, hidden = FALSE WHERE id = :e").param("e", eventId).update();
        UUID organizer = jdbc.sql("SELECT organizer_id FROM events WHERE id = :e")
                .param("e", eventId).query(UUID.class).optional().orElse(null);
        if (organizer != null) badges.evaluate(organizer);
    }

    @Transactional
    public void adminHide(UUID eventId) {
        jdbc.sql("UPDATE events SET hidden = TRUE WHERE id = :e").param("e", eventId).update();
    }

    // ---- helpers ----

    private EventResponse map(java.sql.ResultSet rs) throws java.sql.SQLException {
        double dist = rs.getDouble("dist");
        Double distance = rs.wasNull() ? null : Math.round(dist * 10.0) / 10.0;
        return new EventResponse(uuid(rs, "id"), rs.getString("title"), rs.getString("description"),
                rs.getString("place_name"), rs.getDouble("lat"), rs.getDouble("lng"),
                ts(rs, "starts_at"), ts(rs, "ends_at"), rs.getBoolean("verified"), rs.getBoolean("live"),
                rs.getLong("confirmations"), rs.getBoolean("mine"), distance, author(rs));
    }

    private static void validatePoint(double lat, double lng) {
        if (lat < MIN_LAT || lat > MAX_LAT || lng < MIN_LNG || lng > MAX_LNG) {
            throw bad("Location must be inside Nigeria");
        }
    }

    static double haversineKm(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1), dLng = Math.toRadians(lng2 - lng1);
        double a = Math.pow(Math.sin(dLat / 2), 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.pow(Math.sin(dLng / 2), 2);
        return 6371 * 2 * Math.asin(Math.min(1.0, Math.sqrt(a)));
    }

    private static ResponseStatusException bad(String m) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, m);
    }
}
