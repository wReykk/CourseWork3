package ua.kpi.resonance.library.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record RecordListenRequest(@NotNull UUID trackId, @Min(0) int listenedSec) {
}
