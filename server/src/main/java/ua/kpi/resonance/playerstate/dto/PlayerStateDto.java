package ua.kpi.resonance.playerstate.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import ua.kpi.resonance.playerstate.RepeatMode;

/** Used both as the PUT body and the GET answer; {@code updatedAt} in a request is ignored. */
public record PlayerStateDto(
        @Valid QueueItemDto currentItem,
        @PositiveOrZero float positionSec,
        @DecimalMin("0") @DecimalMax("1") float volume,
        boolean shuffle,
        @NotNull RepeatMode repeatMode,
        @Size(max = 1000) List<@Valid @NotNull QueueItemDto> queue,
        EqStateDto eq,
        Instant updatedAt) {
}
