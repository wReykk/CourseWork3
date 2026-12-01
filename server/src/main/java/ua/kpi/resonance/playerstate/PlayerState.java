package ua.kpi.resonance.playerstate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import ua.kpi.resonance.playerstate.dto.EqStateDto;
import ua.kpi.resonance.playerstate.dto.QueueItemDto;

/** One row per user: what was playing, where, and the queue, so another device can continue. */
@Entity
@Table(name = "player_states")
public class PlayerState {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "current_item", columnDefinition = "jsonb")
    private QueueItemDto currentItem;

    @Column(name = "position_sec", nullable = false)
    private float positionSec;

    @Column(nullable = false)
    private float volume;

    @Column(nullable = false)
    private boolean shuffle;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "repeat_mode", nullable = false, columnDefinition = "repeat_mode")
    private RepeatMode repeatMode;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private List<QueueItemDto> queue = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "up_next", nullable = false, columnDefinition = "jsonb")
    private List<QueueItemDto> upNext = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private EqStateDto eq;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected PlayerState() {
        // for JPA
    }

    public PlayerState(UUID userId) {
        this.userId = userId;
        this.repeatMode = RepeatMode.OFF;
        this.volume = 1;
    }

    public void replace(QueueItemDto currentItem, float positionSec, float volume, boolean shuffle,
            RepeatMode repeatMode, List<QueueItemDto> queue, List<QueueItemDto> upNext, EqStateDto eq) {
        this.currentItem = currentItem;
        this.positionSec = positionSec;
        this.volume = volume;
        this.shuffle = shuffle;
        this.repeatMode = repeatMode;
        this.queue = new ArrayList<>(queue);
        this.upNext = new ArrayList<>(upNext);
        this.eq = eq;
        this.updatedAt = Instant.now();
    }

    public UUID getUserId() {
        return userId;
    }

    public QueueItemDto getCurrentItem() {
        return currentItem;
    }

    public float getPositionSec() {
        return positionSec;
    }

    public float getVolume() {
        return volume;
    }

    public boolean isShuffle() {
        return shuffle;
    }

    public RepeatMode getRepeatMode() {
        return repeatMode;
    }

    public List<QueueItemDto> getQueue() {
        return List.copyOf(queue);
    }

    public List<QueueItemDto> getUpNext() {
        return List.copyOf(upNext);
    }

    public EqStateDto getEq() {
        return eq;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
