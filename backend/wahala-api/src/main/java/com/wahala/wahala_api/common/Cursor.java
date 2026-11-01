package com.wahala.wahala_api.common;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;

/** "Give me the stories older than this one." Stays fast no matter how many stories exist. */
public record Cursor(Instant ts, UUID id) {

    /** Start of the feed: later than any real story. */
    public static final Cursor FIRST = new Cursor(Instant.parse("9999-01-01T00:00:00Z"),
            UUID.fromString("ffffffff-ffff-ffff-ffff-ffffffffffff"));

    /** Blank or missing means "from the top". */
    public static Cursor parse(String raw) {
        if (raw == null || raw.isBlank()) return FIRST;
        try {
            String s = new String(Base64.getUrlDecoder().decode(raw), StandardCharsets.UTF_8);
            int bar = s.indexOf('|');
            return new Cursor(Instant.parse(s.substring(0, bar)), UUID.fromString(s.substring(bar + 1)));
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bad cursor");
        }
    }

    public static String encode(Instant ts, UUID id) {
        return Base64.getUrlEncoder().withoutPadding()
                .encodeToString((ts + "|" + id).getBytes(StandardCharsets.UTF_8));
    }
}
