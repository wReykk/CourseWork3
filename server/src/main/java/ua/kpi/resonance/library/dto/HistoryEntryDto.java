package ua.kpi.resonance.library.dto;

import java.time.Instant;
import java.util.UUID;
import ua.kpi.resonance.catalog.dto.TrackDto;

public record HistoryEntryDto(UUID id, TrackDto track, Instant playedAt, int listenedSec) {
}
