package com.wahala.wahala_api.story;

import com.wahala.wahala_api.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "stories")
@Getter
@Setter
@NoArgsConstructor
public class Story {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false)
    private String body;

    @Column(name = "media_url")
    private String mediaUrl;

    @Column(name = "lesson_tag")
    private String lessonTag;

    @Column(name = "media_type")
    private String mediaType;

    @Column(name = "media_duration_s")
    private Integer mediaDurationSeconds;

    @Column(name = "circle_id")
    private UUID circleId;

    @Column(name = "event_id")
    private UUID eventId;

    private Double lat;
    private Double lng;

    @Column(nullable = false)
    private boolean hidden;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
    }
}
