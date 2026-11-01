package com.wahala.wahala_api.story;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface CommentRepository extends JpaRepository<Comment, UUID> {

    @EntityGraph(attributePaths = "user")
    Page<Comment> findByStory_IdAndHiddenFalseOrderByCreatedAtAsc(UUID storyId, Pageable pageable);

    @EntityGraph(attributePaths = {"user", "story", "story.user"})
    Optional<Comment> findWithUserById(UUID id);
}
