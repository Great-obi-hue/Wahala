package com.wahala.wahala_api.story;

import com.wahala.wahala_api.badge.BadgeService;
import com.wahala.wahala_api.common.Cursor;
import com.wahala.wahala_api.notification.NotificationService;
import com.wahala.wahala_api.media.MediaPolicy;
import com.wahala.wahala_api.story.Dtos.*;
import com.wahala.wahala_api.user.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class StoryService {

    public static final Set<String> LESSON_TAGS =
            Set.of("scam", "money", "transport", "campus", "relationships", "random");

    private final StoryRepository stories;
    private final CommentRepository comments;
    private final StoryInteractionRepository interactions;
    private final MediaPolicy media;
    private final BadgeService badges;
    private final NotificationService notifications;

    /** Signed-out readers all get the same first page, so keep it a few seconds instead of asking the database each time. */
    private static final long FIRST_PAGE_TTL_MS = 10_000;
    private record CachedPage(long at, CursorPage<StoryResponse> page) {}
    private final Map<String, CachedPage> firstPages = new ConcurrentHashMap<>();

    public StoryService(StoryRepository stories, CommentRepository comments,
                        StoryInteractionRepository interactions, MediaPolicy media, BadgeService badges,
                        NotificationService notifications) {
        this.stories = stories;
        this.comments = comments;
        this.interactions = interactions;
        this.media = media;
        this.badges = badges;
        this.notifications = notifications;
    }

    // ---------- stories ----------

    @Transactional
    public StoryResponse create(User author, CreateStoryRequest req) {
        String tag = normaliseTag(req.lessonTag());
        if (req.lessonTag() != null && !req.lessonTag().isBlank() && tag == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "lessonTag must be one of " + LESSON_TAGS);
        }
        media.validate(req.mediaUrl(), req.mediaType(), req.mediaDurationSeconds());

        if (req.circleId() != null && !interactions.isCircleMember(author.getId(), req.circleId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Join this circle before posting in it");
        }
        if (req.eventId() != null && !interactions.eventVisible(req.eventId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That event does not exist");
        }
        int perHour = interactions.accountAgeHours(author.getId()) < 24 ? 5 : 20;   // new accounts get a tighter limit
        if (interactions.storiesPostedSince(author.getId(), 60) >= perHour) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Slow down a little, try again soon");
        }

        Story s = new Story();
        s.setUser(author);
        s.setBody(req.body().trim());
        boolean hasMedia = req.mediaUrl() != null && !req.mediaUrl().isBlank();
        s.setMediaUrl(hasMedia ? req.mediaUrl() : null);
        s.setMediaType(hasMedia ? req.mediaType().toUpperCase() : null);
        s.setMediaDurationSeconds(hasMedia ? req.mediaDurationSeconds() : null);
        s.setLessonTag(tag);
        s.setCircleId(req.circleId());
        s.setEventId(req.eventId());
        s.setLat(req.lat());
        s.setLng(req.lng());
        s = stories.save(s);
        badges.evaluate(author.getId());
        return toResponses(List.of(s), Optional.of(author.getId())).get(0);
    }

    @Transactional(readOnly = true)
    public CursorPage<StoryResponse> feed(String lesson, String cursor, int size, Optional<UUID> viewer) {
        String tag = normaliseTag(lesson);
        if (tag == null && lesson != null && !lesson.isBlank() && !lesson.equalsIgnoreCase("all")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "lesson must be one of " + LESSON_TAGS);
        }
        int n = clamp(size);
        boolean cacheable = viewer.isEmpty() && (cursor == null || cursor.isBlank());
        String key = (tag == null ? "all" : tag) + "|" + n;
        if (cacheable) {
            CachedPage hit = firstPages.get(key);
            if (hit != null && System.currentTimeMillis() - hit.at() < FIRST_PAGE_TTL_MS) return hit.page();
        }
        Cursor c = Cursor.parse(cursor);
        Pageable p = PageRequest.of(0, n + 1);
        List<Story> rows = (tag == null) ? stories.feed(c.ts(), c.id(), p)
                : stories.feedByTag(tag, c.ts(), c.id(), p);
        CursorPage<StoryResponse> page = cursorPage(rows, n, viewer);
        if (cacheable) {
            if (firstPages.size() > 100) firstPages.clear();
            firstPages.put(key, new CachedPage(System.currentTimeMillis(), page));
        }
        return page;
    }

    @Transactional(readOnly = true)
    public CursorPage<StoryResponse> byUser(UUID userId, String cursor, int size, Optional<UUID> viewer) {
        Cursor c = Cursor.parse(cursor);
        int n = clamp(size);
        return cursorPage(stories.byUser(userId, c.ts(), c.id(), PageRequest.of(0, n + 1)), n, viewer);
    }

    @Transactional(readOnly = true)
    public CursorPage<StoryResponse> byCircle(UUID circleId, String cursor, int size, Optional<UUID> viewer) {
        if (!interactions.circleExists(circleId)) throw notFound();
        Cursor c = Cursor.parse(cursor);
        int n = clamp(size);
        return cursorPage(stories.byCircle(circleId, c.ts(), c.id(), PageRequest.of(0, n + 1)), n, viewer);
    }

    @Transactional(readOnly = true)
    public CursorPage<StoryResponse> byEvent(UUID eventId, String cursor, int size, Optional<UUID> viewer) {
        if (!interactions.eventVisible(eventId)) throw notFound();
        Cursor c = Cursor.parse(cursor);
        int n = clamp(size);
        return cursorPage(stories.byEvent(eventId, c.ts(), c.id(), PageRequest.of(0, n + 1)), n, viewer);
    }

    /** Which of these stories has the signed-in user already tapped or saved? One small call per feed page. */
    @Transactional(readOnly = true)
    public Map<UUID, ViewerState> myState(User me, List<UUID> ids) {
        Set<UUID> msm = interactions.mistakeSavedMeBy(me.getId(), ids);
        Set<UUID> saved = interactions.savedBy(me.getId(), ids);
        Map<UUID, ViewerState> out = new LinkedHashMap<>();
        for (UUID id : ids) out.put(id, new ViewerState(msm.contains(id), saved.contains(id)));
        return out;
    }

    @Transactional(readOnly = true)
    public StoryResponse get(UUID id, Optional<UUID> viewer) {
        Story s = stories.findWithUserById(id).filter(x -> !x.isHidden()).orElseThrow(StoryService::notFound);
        return toResponses(List.of(s), viewer).get(0);
    }

    @Transactional
    public void delete(UUID id, User actor) {
        Story s = stories.findWithUserById(id).orElseThrow(StoryService::notFound);
        if (!s.getUser().getId().equals(actor.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only delete your own stories");
        }
        stories.delete(s);
    }

    @Transactional(readOnly = true)
    public PageResponse<StoryResponse> saved(User viewer, int page, int size) {
        Pageable p = pageable(page, size, 50);
        List<UUID> ids = interactions.savedStoryIds(viewer.getId(), p.getPageSize(), (int) p.getOffset());
        Map<UUID, Story> byId = new HashMap<>();
        stories.findByIdIn(ids).forEach(s -> byId.put(s.getId(), s));
        List<Story> ordered = ids.stream().map(byId::get).filter(Objects::nonNull).filter(x -> !x.isHidden()).toList();
        long total = interactions.savedCountFor(viewer.getId());
        List<StoryResponse> content = toResponses(ordered, Optional.of(viewer.getId()));
        boolean last = (long) (p.getPageNumber() + 1) * p.getPageSize() >= total;
        return new PageResponse<>(content, p.getPageNumber(), p.getPageSize(), total, last);
    }

    // ---------- "Mistake saved me" and save (idempotent) ----------

    @Transactional
    public ActionResult setMistakeSavedMe(UUID storyId, User actor, boolean on) {
        Story s = stories.findWithUserById(storyId).orElseThrow(StoryService::notFound);
        UUID authorId = s.getUser().getId();
        if (authorId.equals(actor.getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You can't mark your own story");
        }
        if (on) {
            if (interactions.addMistakeSavedMe(storyId, actor.getId()) == 1) {
                interactions.adjustAuthorHelpfulScore(storyId, +1);
                notifications.notify(authorId, "MISTAKE_SAVED_ME", actor.getId(), storyId, null);
                badges.evaluate(authorId);
            }
        } else if (interactions.removeMistakeSavedMe(storyId, actor.getId()) == 1) {
            interactions.adjustAuthorHelpfulScore(storyId, -1);
        }
        long count = interactions.mistakeSavedMeCounts(List.of(storyId)).getOrDefault(storyId, 0L);
        return new ActionResult(on, count);
    }

    @Transactional
    public ActionResult setSaved(UUID storyId, User actor, boolean on) {
        if (!stories.existsById(storyId)) throw notFound();
        if (on) interactions.addSave(storyId, actor.getId());
        else interactions.removeSave(storyId, actor.getId());
        long count = interactions.saveCounts(List.of(storyId)).getOrDefault(storyId, 0L);
        return new ActionResult(on, count);
    }

    // ---------- comments ----------

    @Transactional(readOnly = true)
    public PageResponse<CommentResponse> comments(UUID storyId, int page, int size, Optional<UUID> viewer) {
        Story story = stories.findWithUserById(storyId).orElseThrow(StoryService::notFound);
        Page<Comment> result = comments.findByStory_IdAndHiddenFalseOrderByCreatedAtAsc(storyId, pageable(page, size, 100));
        UUID authorId = story.getUser().getId();
        List<CommentResponse> content = result.getContent().stream()
                .map(c -> toResponse(c, authorId, viewer)).toList();
        return new PageResponse<>(content, result.getNumber(), result.getSize(),
                result.getTotalElements(), result.isLast());
    }

    @Transactional
    public CommentResponse addComment(UUID storyId, User actor, CreateCommentRequest req) {
        Story story = stories.findWithUserById(storyId).orElseThrow(StoryService::notFound);
        if (interactions.commentsPostedSince(actor.getId(), 10) >= 30) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Slow down a little, try again soon");
        }
        UUID parentId = null;
        UUID parentAuthor = null;
        if (req.parentId() != null) {
            Comment parent = comments.findById(req.parentId()).orElseThrow(() ->
                    new ResponseStatusException(HttpStatus.BAD_REQUEST, "Comment you are replying to was not found"));
            if (!parent.getStory().getId().equals(storyId)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Reply belongs to another story");
            }
            // threads stay one level deep: replying to a reply attaches to the original comment
            parentId = parent.getParentId() != null ? parent.getParentId() : parent.getId();
            parentAuthor = parent.getUser().getId();
        }
        Comment c = new Comment();
        c.setStory(story);
        c.setUser(actor);
        c.setParentId(parentId);
        c.setBody(req.body().trim());
        c = comments.save(c);
        UUID storyAuthor = story.getUser().getId();
        notifications.notify(storyAuthor, "COMMENT", actor.getId(), storyId, c.getBody());
        if (parentAuthor != null && !parentAuthor.equals(storyAuthor)) {
            notifications.notify(parentAuthor, "REPLY", actor.getId(), storyId, c.getBody());
        }
        badges.evaluate(actor.getId());
        return toResponse(c, story.getUser().getId(), Optional.of(actor.getId()));
    }

    @Transactional
    public void deleteComment(UUID commentId, User actor) {
        Comment c = comments.findWithUserById(commentId).orElseThrow(StoryService::notFound);
        boolean mine = c.getUser().getId().equals(actor.getId());
        boolean storyOwner = c.getStory().getUser().getId().equals(actor.getId());
        if (!mine && !storyOwner) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to delete this comment");
        }
        comments.delete(c);
    }

    // ---------- mapping ----------

    /** rows were fetched with limit size + 1: the extra row only tells us another page exists. */
    private CursorPage<StoryResponse> cursorPage(List<Story> rows, int size, Optional<UUID> viewer) {
        boolean more = rows.size() > size;
        List<Story> page = more ? rows.subList(0, size) : rows;
        Story last = page.isEmpty() ? null : page.get(page.size() - 1);
        String next = (more && last != null) ? Cursor.encode(last.getCreatedAt(), last.getId()) : null;
        return CursorPage.of(toResponses(page, viewer), next);
    }

    private static int clamp(int size) {
        return Math.min(Math.max(size, 1), 50);
    }

    /** Builds responses for a whole page with 3 count queries + 2 viewer queries (no N+1). */
    private List<StoryResponse> toResponses(List<Story> list, Optional<UUID> viewer) {
        List<UUID> ids = list.stream().map(Story::getId).toList();
        Map<UUID, Long> msm = interactions.mistakeSavedMeCounts(ids);
        Map<UUID, Long> com = interactions.commentCounts(ids);
        Map<UUID, Long> sav = interactions.saveCounts(ids);
        Set<UUID> myMsm = viewer.map(v -> interactions.mistakeSavedMeBy(v, ids)).orElse(Set.of());
        Set<UUID> mySaved = viewer.map(v -> interactions.savedBy(v, ids)).orElse(Set.of());
        return list.stream().map(s -> new StoryResponse(
                s.getId(), Author.of(s.getUser()), s.getBody(),
                s.getMediaUrl(), s.getMediaType(), media.thumbnail(s.getMediaUrl(), s.getMediaType()),
                s.getMediaDurationSeconds(), s.getLessonTag(), s.getCircleId(), s.getEventId(),
                s.getLat(), s.getLng(), s.getCreatedAt(),
                msm.getOrDefault(s.getId(), 0L), com.getOrDefault(s.getId(), 0L),
                sav.getOrDefault(s.getId(), 0L),
                myMsm.contains(s.getId()), mySaved.contains(s.getId()))).toList();
    }

    private CommentResponse toResponse(Comment c, UUID storyAuthorId, Optional<UUID> viewer) {
        UUID uid = c.getUser().getId();
        return new CommentResponse(c.getId(), c.getParentId(), Author.of(c.getUser()), c.getBody(),
                c.getCreatedAt(), uid.equals(storyAuthorId), viewer.map(uid::equals).orElse(false));
    }

    private static String normaliseTag(String raw) {
        if (raw == null || raw.isBlank() || raw.equalsIgnoreCase("all")) return null;
        String t = raw.trim().toLowerCase(Locale.ROOT);
        return LESSON_TAGS.contains(t) ? t : null;
    }

    private static Pageable pageable(int page, int size, int max) {
        return PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), max));
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Not found");
    }
}
