package ua.kpi.resonance.library;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "liked_tracks")
@IdClass(LikedTrackId.class)
public class LikedTrack {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Id
    @Column(name = "track_id")
    private UUID trackId;

    @Column(name = "liked_at", nullable = false)
    private Instant likedAt;

    protected LikedTrack() {
        // for JPA; rows are inserted by LikedTrackRepository.like
    }
}
