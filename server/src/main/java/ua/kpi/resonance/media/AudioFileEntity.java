package ua.kpi.resonance.media;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import ua.kpi.resonance.catalog.Track;
import ua.kpi.resonance.media.format.AudioFormat;

@Entity
@Table(name = "audio_files")
public class AudioFileEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "track_id")
    private Track track;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(nullable = false, columnDefinition = "audio_format")
    private AudioFormat format;

    private String codec;

    @Column(name = "bitrate_kbps")
    private Integer bitrateKbps;

    @Column(name = "sample_rate_hz")
    private Integer sampleRateHz;

    private Short channels;

    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;

    @Column(name = "storage_path", nullable = false)
    private String storagePath;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected AudioFileEntity() {
        // for JPA
    }

    public AudioFileEntity(Track track, AudioFormat format, String codec, Integer bitrateKbps,
            Integer sampleRateHz, long sizeBytes, String storagePath) {
        this.track = track;
        this.format = format;
        this.codec = codec;
        this.bitrateKbps = bitrateKbps;
        this.sampleRateHz = sampleRateHz;
        this.sizeBytes = sizeBytes;
        this.storagePath = storagePath;
        this.createdAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public Track getTrack() {
        return track;
    }

    public AudioFormat getFormat() {
        return format;
    }

    public String getCodec() {
        return codec;
    }

    public Integer getBitrateKbps() {
        return bitrateKbps;
    }

    public Integer getSampleRateHz() {
        return sampleRateHz;
    }

    public long getSizeBytes() {
        return sizeBytes;
    }

    public String getStoragePath() {
        return storagePath;
    }
}
