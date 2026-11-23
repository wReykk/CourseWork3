package ua.kpi.resonance.library;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import ua.kpi.resonance.catalog.Track;

@Entity
@Table(name = "listening_history")
public class ListeningHistoryEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "track_id")
    private Track track;

    @Column(name = "played_at", nullable = false, updatable = false)
    private Instant playedAt;

    @Column(name = "listened_sec", nullable = false)
    private int listenedSec;

    protected ListeningHistoryEntry() {
        // for JPA
    }

    public ListeningHistoryEntry(UUID userId, Track track, int listenedSec) {
        this.userId = userId;
        this.track = track;
        this.listenedSec = listenedSec;
        this.playedAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public Track getTrack() {
        return track;
    }

    public Instant getPlayedAt() {
        return playedAt;
    }

    public int getListenedSec() {
        return listenedSec;
    }
}
