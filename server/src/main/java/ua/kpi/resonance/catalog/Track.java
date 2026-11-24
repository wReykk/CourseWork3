package ua.kpi.resonance.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import ua.kpi.resonance.media.AudioFileEntity;

@Entity
@Table(name = "tracks")
public class Track {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private String title;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "album_id")
    private Album album;

    @Column(name = "track_number")
    @JdbcTypeCode(SqlTypes.SMALLINT)
    private Integer trackNumber;

    @Column(name = "duration_sec", nullable = false)
    private int durationSec;

    @Column(name = "play_count", nullable = false)
    private long playCount;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    /** The list index is stored in track_artists.position, so the first artist is the main one. */
    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "track_artists",
            joinColumns = @JoinColumn(name = "track_id"),
            inverseJoinColumns = @JoinColumn(name = "artist_id"))
    @OrderColumn(name = "position")
    @BatchSize(size = 100)
    private List<Artist> artists = new ArrayList<>();

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "track_genres",
            joinColumns = @JoinColumn(name = "track_id"),
            inverseJoinColumns = @JoinColumn(name = "genre_id"))
    @BatchSize(size = 100)
    private Set<Genre> genres = new LinkedHashSet<>();

    @OneToMany(mappedBy = "track", fetch = FetchType.LAZY)
    @OrderBy("createdAt, id")
    @BatchSize(size = 100)
    private List<AudioFileEntity> files = new ArrayList<>();

    protected Track() {
        // for JPA
    }

    public Track(String title, Album album, Integer trackNumber, int durationSec) {
        this.title = title;
        this.album = album;
        this.trackNumber = trackNumber;
        this.durationSec = durationSec;
        this.createdAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public Album getAlbum() {
        return album;
    }

    public Integer getTrackNumber() {
        return trackNumber;
    }

    public void setTrackNumber(Integer trackNumber) {
        this.trackNumber = trackNumber;
    }

    public int getDurationSec() {
        return durationSec;
    }

    public long getPlayCount() {
        return playCount;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public List<Artist> getArtists() {
        return artists;
    }

    public Set<Genre> getGenres() {
        return genres;
    }

    public List<AudioFileEntity> getFiles() {
        return files;
    }
}
