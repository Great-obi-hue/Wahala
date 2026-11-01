package com.wahala.wahala_api.story;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Feeds use cursor paging: "stories older than (createdAt, id)". Pass Cursor.FIRST for the first page
 * and ask for size + 1 rows so the caller can tell whether another page exists.
 */
public interface StoryRepository extends JpaRepository<Story, UUID> {

    String OLDER = "(s.createdAt < :c or (s.createdAt = :c and s.id < :id))";
    String ORDER = " order by s.createdAt desc, s.id desc";

    @EntityGraph(attributePaths = "user")
    @Query("select s from Story s where s.hidden = false and " + OLDER + ORDER)
    List<Story> feed(@Param("c") Instant c, @Param("id") UUID id, Pageable p);

    @EntityGraph(attributePaths = "user")
    @Query("select s from Story s where s.hidden = false and s.lessonTag = :tag and " + OLDER + ORDER)
    List<Story> feedByTag(@Param("tag") String tag, @Param("c") Instant c, @Param("id") UUID id, Pageable p);

    @EntityGraph(attributePaths = "user")
    @Query("select s from Story s where s.hidden = false and s.user.id = :uid and " + OLDER + ORDER)
    List<Story> byUser(@Param("uid") UUID uid, @Param("c") Instant c, @Param("id") UUID id, Pageable p);

    @EntityGraph(attributePaths = "user")
    @Query("select s from Story s where s.hidden = false and s.circleId = :cid and " + OLDER + ORDER)
    List<Story> byCircle(@Param("cid") UUID cid, @Param("c") Instant c, @Param("id") UUID id, Pageable p);

    @EntityGraph(attributePaths = "user")
    @Query("select s from Story s where s.hidden = false and s.eventId = :eid and " + OLDER + ORDER)
    List<Story> byEvent(@Param("eid") UUID eid, @Param("c") Instant c, @Param("id") UUID id, Pageable p);

    @EntityGraph(attributePaths = "user")
    Optional<Story> findWithUserById(UUID id);

    @EntityGraph(attributePaths = "user")
    List<Story> findByIdIn(Collection<UUID> ids);
}
