package com.wahala.wahala_api.story;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface StoryRepository extends JpaRepository<Story, UUID> {

    @EntityGraph(attributePaths = "user")
    Page<Story> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @EntityGraph(attributePaths = "user")
    Page<Story> findByLessonTagIgnoreCaseOrderByCreatedAtDesc(String lessonTag, Pageable pageable);
}