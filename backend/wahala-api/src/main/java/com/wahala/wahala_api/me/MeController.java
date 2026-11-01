package com.wahala.wahala_api.me;

import com.wahala.wahala_api.auth.CurrentUser;
import com.wahala.wahala_api.badge.BadgeService;
import com.wahala.wahala_api.badge.BadgeService.BadgeResponse;
import com.wahala.wahala_api.media.MediaPolicy;
import com.wahala.wahala_api.story.Dtos.*;
import com.wahala.wahala_api.story.StoryService;
import com.wahala.wahala_api.user.User;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Types;
import java.util.List;
import java.util.UUID;

import static com.wahala.wahala_api.common.Sql.uuid;

/** Profile, settings, saved lessons and delete-account for the signed-in user, plus public profiles. */
@RestController
@RequestMapping("/api")
public class MeController {

    public record ProfileResponse(UUID id, String displayName, String avatarUrl, String city, String bio,
                                  int helpfulScore, long storyCount, List<BadgeResponse> badges) {}

    public record UpdateProfileRequest(
            @Size(min = 2, max = 40) String displayName,
            @Size(max = 500) String avatarUrl,
            @Size(max = 100) String city,
            @Size(max = 300) String bio) {}

    public record Settings(
            @NotNull @Pattern(regexp = "EVERYONE|CIRCLES|NOBODY") String dmPolicy,
            boolean notifyComments,
            boolean notifyMessages,
            boolean notifyEvents) {}

    private final CurrentUser current;
    private final StoryService stories;
    private final BadgeService badges;
    private final MediaPolicy media;
    private final JdbcClient jdbc;

    public MeController(CurrentUser current, StoryService stories, BadgeService badges,
                        MediaPolicy media, JdbcClient jdbc) {
        this.current = current;
        this.stories = stories;
        this.badges = badges;
        this.media = media;
        this.jdbc = jdbc;
    }

    @GetMapping("/me")
    public ProfileResponse me() {
        return profile(current.require().getId());
    }

    @GetMapping("/users/{id}/profile")
    public ProfileResponse publicProfile(@PathVariable UUID id) {
        return profile(id);
    }

    @PatchMapping("/me")
    public ProfileResponse update(@Valid @RequestBody UpdateProfileRequest req) {
        User me = current.require();
        if (req.avatarUrl() != null && !req.avatarUrl().isBlank()) media.requireAllowedUrl(req.avatarUrl());
        jdbc.sql("""
                UPDATE users SET display_name = COALESCE(:dn, display_name), avatar_url = COALESCE(:av, avatar_url),
                       city = COALESCE(:city, city), bio = COALESCE(:bio, bio) WHERE id = :id
                """)
                .param("dn", blankToNull(req.displayName()), Types.VARCHAR)
                .param("av", blankToNull(req.avatarUrl()), Types.VARCHAR)
                .param("city", blankToNull(req.city()), Types.VARCHAR)
                .param("bio", req.bio(), Types.VARCHAR)
                .param("id", me.getId()).update();
        return profile(me.getId());
    }

    /** Deletes the account and everything it posted. (The Firebase login is deleted from the front end.) */
    @DeleteMapping("/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAccount() {
        User me = current.require();
        jdbc.sql("DELETE FROM users WHERE id = :id").param("id", me.getId()).update();
    }

    @GetMapping("/me/settings")
    public Settings settings() {
        UUID id = current.require().getId();
        return jdbc.sql("SELECT dm_policy, notify_comments, notify_messages, notify_events FROM user_settings WHERE user_id = :u")
                .param("u", id)
                .query((rs, i) -> new Settings(rs.getString("dm_policy"), rs.getBoolean("notify_comments"),
                        rs.getBoolean("notify_messages"), rs.getBoolean("notify_events")))
                .optional().orElse(new Settings("CIRCLES", true, true, true));
    }

    @PutMapping("/me/settings")
    public Settings saveSettings(@Valid @RequestBody Settings s) {
        UUID id = current.require().getId();
        jdbc.sql("""
                INSERT INTO user_settings (user_id, dm_policy, notify_comments, notify_messages, notify_events, updated_at)
                VALUES (:u, :dm, :nc, :nm, :ne, now())
                ON CONFLICT (user_id) DO UPDATE SET dm_policy = :dm, notify_comments = :nc,
                    notify_messages = :nm, notify_events = :ne, updated_at = now()
                """)
                .param("u", id).param("dm", s.dmPolicy()).param("nc", s.notifyComments())
                .param("nm", s.notifyMessages()).param("ne", s.notifyEvents()).update();
        return s;
    }

    /** The "Saved lessons" screen. */
    @GetMapping("/me/saved")
    public PageResponse<StoryResponse> saved(@RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "20") int size) {
        return stories.saved(current.require(), page, size);
    }

    // ---- badges ----

    @GetMapping("/badges")
    public List<BadgeResponse> catalog() {
        return badges.catalog();
    }

    @GetMapping("/users/{id}/badges")
    public List<BadgeResponse> userBadges(@PathVariable UUID id) {
        return badges.forUser(id);
    }

    // ---- helpers ----

    private ProfileResponse profile(UUID id) {
        return jdbc.sql("""
                SELECT id, display_name, avatar_url, city, bio, COALESCE(helpful_score, 0) AS helpful,
                       (SELECT COUNT(*) FROM stories s WHERE s.user_id = users.id) AS stories
                FROM users WHERE id = :id AND suspended = FALSE
                """).param("id", id)
                .query((rs, i) -> new ProfileResponse(uuid(rs, "id"), rs.getString("display_name"),
                        rs.getString("avatar_url"), rs.getString("city"), rs.getString("bio"),
                        rs.getInt("helpful"), rs.getLong("stories"), badges.forUser(id)))
                .optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
