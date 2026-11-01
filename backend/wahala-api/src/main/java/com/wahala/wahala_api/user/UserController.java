package com.wahala.wahala_api.user;

import com.wahala.wahala_api.media.MediaPolicy;
import com.wahala.wahala_api.story.Dtos.Author;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

/**
 * Creating a profile. In firebase mode the person's identity comes ONLY from their verified login token,
 * never from the request body, so nobody can create or take over a profile for someone else's login.
 * Calling it again is harmless: it returns the profile that already exists.
 */
@RestController
@RequestMapping("/api/users")
public class UserController {

    public record CreateUserRequest(
            @Size(max = 128) String firebaseUid,          // only used in dev mode
            @NotBlank @Size(min = 2, max = 40) String displayName,
            @Size(max = 500) String avatarUrl,
            @Size(max = 100) String city) {}

    private final UserRepository users;
    private final JdbcClient jdbc;
    private final MediaPolicy media;
    private final String mode;

    public UserController(UserRepository users, JdbcClient jdbc, MediaPolicy media,
                          @Value("${wahala.auth.mode:dev}") String mode) {
        this.users = users;
        this.jdbc = jdbc;
        this.media = media;
        this.mode = mode;
    }

    @PostMapping
    public ResponseEntity<Author> create(@Valid @RequestBody CreateUserRequest req) {
        String uid = uidFromRequest(req);
        var existing = users.findByFirebaseUid(uid);
        if (existing.isPresent()) return ResponseEntity.ok(Author.of(existing.get()));

        if (req.avatarUrl() != null && !req.avatarUrl().isBlank()) media.requireAllowedUrl(req.avatarUrl());
        try {
            UUID id = jdbc.sql("INSERT INTO users (firebase_uid, display_name, avatar_url, city, helpful_score) "
                            + "VALUES (:uid, :dn, :av, :city, 0) RETURNING id")
                    .param("uid", uid).param("dn", req.displayName().trim())
                    .param("av", blankToNull(req.avatarUrl())).param("city", blankToNull(req.city()))
                    .query(UUID.class).single();
            return ResponseEntity.status(HttpStatus.CREATED).body(Author.of(users.findById(id).orElseThrow()));
        } catch (DuplicateKeyException race) {
            // two taps at once: the other request won, return its profile
            return ResponseEntity.ok(Author.of(users.findByFirebaseUid(uid).orElseThrow()));
        }
    }

    @GetMapping("/{id}")
    public Author get(@PathVariable UUID id) {
        return users.findById(id).map(Author::of)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private String uidFromRequest(CreateUserRequest req) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth instanceof JwtAuthenticationToken jwt) return jwt.getToken().getSubject();
        if ("dev".equals(mode) && req.firebaseUid() != null && !req.firebaseUid().isBlank()) {
            return req.firebaseUid().trim();
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in first");
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
