package com.wahala.wahala_api.story;

import com.wahala.wahala_api.user.User;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class Dtos {

    private Dtos() {}

    public record Author(UUID id, String displayName, String avatarUrl, String city) {
        public static Author of(User u) {
            return new Author(u.getId(), u.getDisplayName(), u.getAvatarUrl(), u.getCity());
        }
    }

    public record CreateStoryRequest(
            @NotBlank @Size(max = 2000) String body,
            @Size(max = 500) String mediaUrl,
            String mediaType,
            Integer mediaDurationSeconds,
            String lessonTag,
            UUID circleId,
            UUID eventId,
            Double lat,
            Double lng) {}

    public record StoryResponse(
            UUID id,
            Author author,
            String body,
            String mediaUrl,
            String mediaType,
            String mediaThumbUrl,
            Integer mediaDurationSeconds,
            String lessonTag,
            UUID circleId,
            UUID eventId,
            Double lat,
            Double lng,
            Instant createdAt,
            long mistakeSavedMeCount,
            long commentCount,
            long savedCount,
            boolean mistakeSavedByMe,
            boolean savedByMe) {}

    public record CreateCommentRequest(
            @NotBlank @Size(max = 1000) String body,
            UUID parentId) {}

    public record CommentResponse(
            UUID id,
            UUID parentId,
            Author author,
            String body,
            Instant createdAt,
            boolean byStoryAuthor,
            boolean mine) {}

    /** Result of tapping "Mistake saved me" or save: the new state and the new total. */
    public record ActionResult(boolean active, long count) {}

    /** Cursor paging: send nextCursor back as ?cursor= to get the next (older) page. */
    public record CursorPage<T>(List<T> content, String nextCursor, boolean hasMore, boolean last) {
        public static <T> CursorPage<T> of(List<T> content, String nextCursor) {
            return new CursorPage<>(content, nextCursor, nextCursor != null, nextCursor == null);
        }
    }

    public record ViewerState(boolean mistakeSavedByMe, boolean savedByMe) {}

    public record MyStateRequest(@jakarta.validation.constraints.NotNull
                                 @jakarta.validation.constraints.Size(max = 100) List<UUID> ids) {}

    /** Same field names as Spring's Page so existing front-end code keeps working. */
    public record PageResponse<T>(List<T> content, int page, int size, long totalElements, boolean last) {}
}
