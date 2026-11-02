package com.wahala.wahala_api.suggestion;

import com.wahala.wahala_api.auth.CurrentUser;
import com.wahala.wahala_api.story.Dtos.ActionResult;
import com.wahala.wahala_api.story.Dtos.PageResponse;
import com.wahala.wahala_api.suggestion.SuggestionService.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api")
public class SuggestionController {

    private final SuggestionService service;
    private final CurrentUser current;

    public SuggestionController(SuggestionService service, CurrentUser current) {
        this.service = service;
        this.current = current;
    }

    /** sort = top (most votes) | new. status optional: OPEN | PLANNED | DONE | DECLINED. */
    @GetMapping("/suggestions")
    public PageResponse<SuggestionResponse> list(@RequestParam(defaultValue = "top") String sort,
                                                 @RequestParam(required = false) String status,
                                                 @RequestParam(defaultValue = "0") int page,
                                                 @RequestParam(defaultValue = "20") int size) {
        return service.list(current.require(), sort, status, page, size);
    }

    @PostMapping("/suggestions")
    @ResponseStatus(HttpStatus.CREATED)
    public SuggestionResponse create(@Valid @RequestBody CreateRequest req) {
        return service.create(current.require(), req);
    }

    @PutMapping("/suggestions/{id}/vote")
    public ActionResult vote(@PathVariable UUID id) {
        return service.vote(current.require(), id, true);
    }

    @DeleteMapping("/suggestions/{id}/vote")
    public ActionResult unvote(@PathVariable UUID id) {
        return service.vote(current.require(), id, false);
    }

    @DeleteMapping("/suggestions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(current.require(), id);
    }

    // ---- admin only ----

    @PatchMapping("/admin/suggestions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setStatus(@PathVariable UUID id, @Valid @RequestBody StatusRequest req) {
        service.setStatus(current.requireAdmin(), id, req.status());
    }
}
