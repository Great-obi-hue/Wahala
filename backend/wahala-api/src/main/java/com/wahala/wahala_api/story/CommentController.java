package com.wahala.wahala_api.story;

import com.wahala.wahala_api.auth.CurrentUser;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/comments")
public class CommentController {

    private final StoryService service;
    private final CurrentUser current;

    public CommentController(StoryService service, CurrentUser current) {
        this.service = service;
        this.current = current;
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.deleteComment(id, current.require());
    }
}
