package com.wahala.wahala_api.event;

import com.wahala.wahala_api.auth.CurrentUser;
import com.wahala.wahala_api.event.EventService.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/events")
public class EventController {

    private final EventService service;
    private final CurrentUser current;

    public EventController(EventService service, CurrentUser current) {
        this.service = service;
        this.current = current;
    }

    /** The Live pulse map: events around a point. status = live | upcoming | all */
    @GetMapping("/nearby")
    public List<EventResponse> nearby(@RequestParam double lat, @RequestParam double lng,
                                      @RequestParam(defaultValue = "10") double radiusKm,
                                      @RequestParam(defaultValue = "all") String status,
                                      @RequestParam(defaultValue = "50") int limit) {
        return service.nearby(lat, lng, radiusKm, status, limit, current.findId());
    }

    @GetMapping("/{id}")
    public EventResponse get(@PathVariable UUID id,
                             @RequestParam(required = false) Double lat,
                             @RequestParam(required = false) Double lng) {
        return service.get(id, current.findId(), lat, lng);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EventResponse create(@Valid @RequestBody CreateEventRequest req) {
        return service.create(current.require(), req);
    }

    @PostMapping("/{id}/checkin")
    public CheckinResult checkin(@PathVariable UUID id, @Valid @RequestBody CheckinRequest req) {
        return service.checkin(id, current.require(), req);
    }

    @PostMapping("/{id}/report")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void report(@PathVariable UUID id) {
        service.report(id, current.require());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(id, current.require());
    }
}
