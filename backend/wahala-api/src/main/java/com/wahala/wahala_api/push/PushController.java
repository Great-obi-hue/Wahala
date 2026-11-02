package com.wahala.wahala_api.push;

import com.wahala.wahala_api.auth.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/** The browser tells us "send notifications for this person to this token". */
@RestController
@RequestMapping("/api/me/push-token")
public class PushController {

    public record TokenRequest(@NotBlank @Size(max = 4096) String token) {}

    private final PushService push;
    private final CurrentUser current;

    public PushController(PushService push, CurrentUser current) {
        this.push = push;
        this.current = current;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void register(@Valid @RequestBody TokenRequest req,
                         @RequestHeader(value = "User-Agent", required = false) String userAgent) {
        push.register(current.require().getId(), req.token(), userAgent);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unregister(@RequestParam String token) {
        push.unregister(current.require().getId(), token);
    }
}
