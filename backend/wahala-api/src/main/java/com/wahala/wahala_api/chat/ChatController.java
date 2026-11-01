package com.wahala.wahala_api.chat;

import com.wahala.wahala_api.auth.CurrentUser;
import com.wahala.wahala_api.chat.ChatService.*;
import com.wahala.wahala_api.story.Dtos.Author;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class ChatController {

    private final ChatService service;
    private final CurrentUser current;

    public ChatController(ChatService service, CurrentUser current) {
        this.service = service;
        this.current = current;
    }

    @PostMapping("/conversations")
    @ResponseStatus(HttpStatus.CREATED)
    public ConversationResponse start(@Valid @RequestBody StartRequest req) {
        return service.start(current.require(), req);
    }

    /** box=inbox (default) or box=requests */
    @GetMapping("/conversations")
    public List<ConversationResponse> list(@RequestParam(defaultValue = "inbox") String box) {
        return service.list(current.require(), box);
    }

    @GetMapping("/conversations/unread-count")
    public Map<String, Long> unread() {
        return Map.of("unread", service.unreadTotal(current.require()));
    }

    /** Poll with ?after=<createdAt of the newest message you have> every few seconds while a chat is open. */
    @GetMapping("/conversations/{id}/messages")
    public List<MessageResponse> messages(@PathVariable UUID id,
                                          @RequestParam(required = false) Instant after,
                                          @RequestParam(defaultValue = "50") int limit) {
        return service.messages(current.require(), id, after, limit);
    }

    @PostMapping("/conversations/{id}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    public MessageResponse send(@PathVariable UUID id, @Valid @RequestBody SendRequest req) {
        return service.send(current.require(), id, req);
    }

    @PostMapping("/conversations/{id}/accept")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void accept(@PathVariable UUID id) {
        service.accept(current.require(), id);
    }

    @DeleteMapping("/conversations/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(current.require(), id);
    }

    @PutMapping("/users/{id}/block")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void block(@PathVariable UUID id) {
        service.block(current.require(), id);
    }

    @DeleteMapping("/users/{id}/block")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unblock(@PathVariable UUID id) {
        service.unblock(current.require(), id);
    }

    @GetMapping("/me/blocks")
    public List<Author> blocked() {
        return service.blocked(current.require());
    }
}
