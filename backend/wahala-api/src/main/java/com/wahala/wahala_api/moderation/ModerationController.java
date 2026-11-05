package com.wahala.wahala_api.moderation;

import com.wahala.wahala_api.auth.CurrentUser;
import com.wahala.wahala_api.event.EventService;
import com.wahala.wahala_api.moderation.ModerationService.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class ModerationController {

    private final ModerationService service;
    private final EventService events;
    private final CurrentUser current;

    public ModerationController(ModerationService service, EventService events, CurrentUser current) {
        this.service = service;
        this.events = events;
        this.current = current;
    }

    /** Any signed-in user can report a story, comment, event, message or user. */
    @PostMapping("/reports")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void report(@Valid @RequestBody ReportRequest req) {
        service.report(current.require(), req);
    }

    // ---- admin only ----

    /** Lets the app know whether to show admin tools. Never errors: signed-out or normal users get false. */
    @GetMapping("/admin/me")
    public java.util.Map<String, Boolean> adminMe() {
        try {
            current.requireAdmin();
            return java.util.Map.of("admin", true);
        } catch (org.springframework.web.server.ResponseStatusException e) {
            return java.util.Map.of("admin", false);
        }
    }

    @GetMapping("/admin/reports")
    public List<ReportResponse> reports(@RequestParam(defaultValue = "OPEN") String status,
                                        @RequestParam(defaultValue = "50") int limit) {
        current.requireAdmin();
        return service.open(status, limit);
    }

    @PostMapping("/admin/reports/{id}/resolve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resolve(@PathVariable UUID id, @RequestBody ResolveRequest req) {
        current.requireAdmin();
        service.resolve(id, req);
    }

    @PostMapping("/admin/events/{id}/verify")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void verifyEvent(@PathVariable UUID id) {
        current.requireAdmin();
        events.adminVerify(id);
    }

    @PostMapping("/admin/events/{id}/hide")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void hideEvent(@PathVariable UUID id) {
        current.requireAdmin();
        events.adminHide(id);
    }

    @PutMapping("/admin/users/{id}/suspend")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void suspend(@PathVariable UUID id) {
        current.requireAdmin();
        service.setSuspended(id, true);
    }

    @DeleteMapping("/admin/users/{id}/suspend")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unsuspend(@PathVariable UUID id) {
        current.requireAdmin();
        service.setSuspended(id, false);
    }
}
