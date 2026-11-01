package com.wahala.wahala_api.story;

import com.wahala.wahala_api.auth.CurrentUser;
import com.wahala.wahala_api.story.Dtos.*;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api/stories")
public class StoryController {

    private final StoryService service;
    private final CurrentUser current;

    public StoryController(StoryService service, CurrentUser current) {
        this.service = service;
        this.current = current;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public StoryResponse create(@Valid @RequestBody CreateStoryRequest req) {
        return service.create(current.require(), req);
    }

    @GetMapping
    public ResponseEntity<CursorPage<StoryResponse>> feed(@RequestParam(required = false) String lesson,
                                                          @RequestParam(required = false) String cursor,
                                                          @RequestParam(defaultValue = "20") int size) {
        var viewer = current.findId();
        var page = service.feed(lesson, cursor, size, viewer);
        // Requests with no sign-in token are the same for everyone, so a CDN may keep them for a few seconds.
        // Front end tip: fetch the feed WITHOUT the token, then call /my-state with it.
        return viewer.isEmpty()
                ? ResponseEntity.ok().cacheControl(CacheControl.maxAge(10, TimeUnit.SECONDS).cachePublic()).body(page)
                : ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(page);
    }

    /** Body {"ids":[...]} (max 100): which of these has the signed-in user tapped "Mistake saved me" on / saved? */
    @PostMapping("/my-state")
    public Map<UUID, ViewerState> myState(@Valid @RequestBody MyStateRequest req) {
        return current.find().map(u -> service.myState(u, req.ids())).orElse(Map.of());
    }

    @GetMapping("/{id}")
    public StoryResponse get(@PathVariable UUID id) {
        return service.get(id, current.findId());
    }

    @GetMapping("/user/{userId}")
    public CursorPage<StoryResponse> byUser(@PathVariable UUID userId,
                                            @RequestParam(required = false) String cursor,
                                            @RequestParam(defaultValue = "20") int size) {
        return service.byUser(userId, cursor, size, current.findId());
    }

    @GetMapping("/circle/{circleId}")
    public CursorPage<StoryResponse> byCircle(@PathVariable UUID circleId,
                                              @RequestParam(required = false) String cursor,
                                              @RequestParam(defaultValue = "20") int size) {
        return service.byCircle(circleId, cursor, size, current.findId());
    }

    @GetMapping("/event/{eventId}")
    public CursorPage<StoryResponse> byEvent(@PathVariable UUID eventId,
                                             @RequestParam(required = false) String cursor,
                                             @RequestParam(defaultValue = "20") int size) {
        return service.byEvent(eventId, cursor, size, current.findId());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(id, current.require());
    }

    // "Mistake saved me" - PUT = on, DELETE = off. Safe to repeat.
    @PutMapping("/{id}/mistake-saved-me")
    public ActionResult mistakeSavedMe(@PathVariable UUID id) {
        return service.setMistakeSavedMe(id, current.require(), true);
    }

    @DeleteMapping("/{id}/mistake-saved-me")
    public ActionResult undoMistakeSavedMe(@PathVariable UUID id) {
        return service.setMistakeSavedMe(id, current.require(), false);
    }

    // Save to my lessons - PUT = save, DELETE = unsave.
    @PutMapping("/{id}/save")
    public ActionResult save(@PathVariable UUID id) {
        return service.setSaved(id, current.require(), true);
    }

    @DeleteMapping("/{id}/save")
    public ActionResult unsave(@PathVariable UUID id) {
        return service.setSaved(id, current.require(), false);
    }

    // Comments (loaded only when the comment icon is tapped)
    @GetMapping("/{id}/comments")
    public PageResponse<CommentResponse> comments(@PathVariable UUID id,
                                                  @RequestParam(defaultValue = "0") int page,
                                                  @RequestParam(defaultValue = "30") int size) {
        return service.comments(id, page, size, current.findId());
    }

    @PostMapping("/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public CommentResponse addComment(@PathVariable UUID id, @Valid @RequestBody CreateCommentRequest req) {
        return service.addComment(id, current.require(), req);
    }
}
