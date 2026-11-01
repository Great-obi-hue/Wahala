package com.wahala.wahala_api.auth;

import com.wahala.wahala_api.user.User;
import com.wahala.wahala_api.user.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.UUID;

/**
 * Who is making this request?
 *  - firebase mode: the Firebase ID token's uid, matched to users.firebase_uid
 *  - dev mode (default): an "X-User-Id: <uuid>" header, so you can test with curl
 */
@Component
public class CurrentUser {

    private final UserRepository users;
    private final JdbcClient jdbc;
    private final String mode;

    public CurrentUser(UserRepository users, JdbcClient jdbc, @Value("${wahala.auth.mode:dev}") String mode) {
        this.users = users;
        this.jdbc = jdbc;
        this.mode = mode;
    }

    public Optional<User> find() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth instanceof JwtAuthenticationToken jwt) {
            return users.findByFirebaseUid(jwt.getToken().getSubject());
        }
        if ("dev".equals(mode) && RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes a) {
            String header = a.getRequest().getHeader("X-User-Id");
            if (header != null) {
                try {
                    return users.findById(UUID.fromString(header.trim()));
                } catch (IllegalArgumentException ignored) {
                    return Optional.empty();
                }
            }
        }
        return Optional.empty();
    }

    public Optional<UUID> findId() {
        return find().map(User::getId);
    }

    /** Signed-in and not suspended. Use for anything that writes. */
    public User require() {
        User u = find().orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                "Sign in required (or your profile has not been created yet)"));
        boolean suspended = jdbc.sql("SELECT suspended FROM users WHERE id = :id")
                .param("id", u.getId()).query(Boolean.class).optional().orElse(false);
        if (suspended) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This account has been suspended");
        }
        return u;
    }

    public User requireAdmin() {
        User u = require();
        String role = jdbc.sql("SELECT role FROM users WHERE id = :id")
                .param("id", u.getId()).query(String.class).optional().orElse("USER");
        if (!"ADMIN".equals(role)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admins only");
        return u;
    }
}
