package com.wahala.wahala_api.notification;

import com.wahala.wahala_api.auth.CurrentUser;
import com.wahala.wahala_api.notification.NotificationService.NotificationResponse;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService service;
    private final CurrentUser current;

    public NotificationController(NotificationService service, CurrentUser current) {
        this.service = service;
        this.current = current;
    }

    @GetMapping
    public List<NotificationResponse> list(@RequestParam(defaultValue = "30") int limit) {
        return service.list(current.require(), limit);
    }

    /** Poll this (every 30 to 60 seconds) for the red dot on the bell. */
    @GetMapping("/unread-count")
    public Map<String, Long> unread() {
        return Map.of("unread", service.unreadCount(current.require()));
    }

    @PostMapping("/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void readAll() {
        service.markAllRead(current.require());
    }

    @PostMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void read(@PathVariable UUID id) {
        service.markRead(current.require(), id);
    }
}
