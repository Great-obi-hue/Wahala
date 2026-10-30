package com.wahala.wahala_api.user;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserRepository userRepository;

    public record CreateUserRequest(
            @NotBlank String firebaseUid,
            @NotBlank String displayName,
            String city) {}

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public User create(@Valid @RequestBody CreateUserRequest request) {
        User user = User.builder()
                .firebaseUid(request.firebaseUid())
                .displayName(request.displayName())
                .city(request.city())
                .build();
        return userRepository.save(user);
    }

    @GetMapping("/{id}")
    public User getById(@PathVariable UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }
}