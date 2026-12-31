package com.wahala.wahala_api.event;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Cheap "is the server awake?" address for UptimeRobot. It never touches the database, so it keeps
 * Render awake without keeping Neon's compute running (Neon's free allowance is limited).
 * It lives under /api/events/ because that path is already public in SecurityConfig.
 */
@RestController
public class PingController {

    @GetMapping("/api/events/ping")
    public Map<String, Boolean> ping() {
        return Map.of("ok", true);
    }
}
