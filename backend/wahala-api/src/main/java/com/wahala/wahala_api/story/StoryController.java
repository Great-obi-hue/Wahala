package com.wahala.wahala_api.story;

import com.wahala.wahala_api.user.User;
import com.wahala.wahala_api.user.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/stories")
@RequiredArgsConstructor
public class StoryController {

    private final StoryRepository storyRepository;
    private final UserRepository userRepository;

    public record CreateStoryRequest(
            @NotNull UUID userId,
            @NotBlank @Size(max = 2000) String body,
            String mediaUrl,
            String lessonTag,
            Double lat,
            Double lng) {}

    public record StoryResponse(
            UUID id,
            UUID userId,
            String authorName,
            String body,
            String mediaUrl,
            String lessonTag,
            Double lat,
            Double lng,
            Instant createdAt) {

        static StoryResponse from(Story s) {
            return new StoryResponse(
                    s.getId(),
                    s.getUser().getId(),
                    s.getUser().getDisplayName(),
                    s.getBody(),
                    s.getMediaUrl(),
                    s.getLessonTag(),
                    s.getLat(),
                    s.getLng(),
                    s.getCreatedAt());
        }
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public StoryResponse create(@Valid @RequestBody CreateStoryRequest request) {
        User author = userRepository.findById(request.userId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        Story story = Story.builder()
                .user(author)
                .body(request.body())
                .mediaUrl(request.mediaUrl())
                .lessonTag(request.lessonTag())
                .lat(request.lat())
                .lng(request.lng())
                .build();

        return StoryResponse.from(storyRepository.save(story));
    }

    @GetMapping
    public List<StoryResponse> feed(
            @RequestParam(required = false) String lesson,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50));

        Page<Story> stories = (lesson == null || lesson.isBlank())
                ? storyRepository.findAllByOrderByCreatedAtDesc(pageable)
                : storyRepository.findByLessonTagIgnoreCaseOrderByCreatedAtDesc(lesson, pageable);

        return stories.map(StoryResponse::from).getContent();
    }
}