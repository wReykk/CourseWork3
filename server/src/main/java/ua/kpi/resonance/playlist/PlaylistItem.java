package ua.kpi.resonance.playlist;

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
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import ua.kpi.resonance.catalog.Track;
import ua.kpi.resonance.media.format.AudioFormat;
import ua.kpi.resonance.playlist.dto.LocalItemDto;

@Entity
@Table(name = "playlist_items")
public class PlaylistItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "playlist_id", nullable = false, updatable = false)
    private UUID playlistId;

    /** Null for a local file. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "track_id")
    private Track track;

    @Column(name = "local_path")
    private String localPath;

    @Column(name = "local_title")
    private String localTitle;

    @Column(name = "local_artist")
    private String localArtist;

    @Column(name = "local_duration_sec")
    private Integer localDurationSec;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "local_format", columnDefinition = "audio_format")
    private AudioFormat localFormat;

    @Column(nullable = false)
    private int position;

    @Column(name = "added_at", nullable = false, updatable = false)
    private Instant addedAt;

    protected PlaylistItem() {
        // for JPA
    }

    public PlaylistItem(UUID playlistId, Track track, int position) {
        this.playlistId = playlistId;
        this.track = track;
        this.position = position;
        this.addedAt = Instant.now();
    }

    /** A file of the owner's computer: only its path and tags are stored. */
    public PlaylistItem(UUID playlistId, LocalItemDto local, int position) {
        this.playlistId = playlistId;
        this.localPath = local.path().strip();
        this.localTitle = local.title().strip();
        this.localArtist = local.artist() == null ? "" : local.artist().strip();
        this.localDurationSec = local.durationSec();
        this.localFormat = local.format();
        this.position = position;
        this.addedAt = Instant.now();
    }

    /** The local file this item points to, or null for a catalog track. */
    public LocalItemDto getLocal() {
        return localPath == null ? null
                : new LocalItemDto(localPath, localTitle, localArtist, localDurationSec, localFormat);
    }

    public UUID getId() {
        return id;
    }

    public Track getTrack() {
        return track;
    }

    public int getPosition() {
        return position;
    }

    public void setPosition(int position) {
        this.position = position;
    }

    public Instant getAddedAt() {
        return addedAt;
    }
}
