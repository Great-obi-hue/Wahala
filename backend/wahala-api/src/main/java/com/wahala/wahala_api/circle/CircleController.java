package com.wahala.wahala_api.circle;

import com.wahala.wahala_api.auth.CurrentUser;
import com.wahala.wahala_api.circle.CircleService.*;
import com.wahala.wahala_api.story.Dtos.PageResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/circles")
public class CircleController {

    private final CircleService service;
    private final CurrentUser current;

    public CircleController(CircleService service, CurrentUser current) {
        this.service = service;
        this.current = current;
    }

    @GetMapping
    public PageResponse<CircleResponse> list(@RequestParam(required = false) String q,
                                             @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "20") int size) {
        return service.list(q, page, size, current.findId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CircleResponse create(@Valid @RequestBody CreateCircleRequest req) {
        return service.create(current.require(), req);
    }

    @GetMapping("/{id}")
    public CircleResponse get(@PathVariable UUID id) {
        return service.get(id, current.findId());
    }

    @GetMapping("/{id}/members")
    public List<MemberResponse> members(@PathVariable UUID id, @RequestParam(defaultValue = "50") int limit) {
        return service.members(id, limit);
    }

    @PutMapping("/{id}/membership")
    public CircleResponse join(@PathVariable UUID id) {
        var me = current.require();
        service.join(id, me);
        return service.get(id, java.util.Optional.of(me.getId()));
    }

    @DeleteMapping("/{id}/membership")
    public CircleResponse leave(@PathVariable UUID id) {
        var me = current.require();
        service.leave(id, me);
        return service.get(id, java.util.Optional.of(me.getId()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(id, current.require());
    }
}
