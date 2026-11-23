package ua.kpi.resonance.playlist.dto;

import java.time.Instant;
import java.util.UUID;
import ua.kpi.resonance.catalog.dto.TrackDto;

public record PlaylistItemDto(UUID id, int position, TrackDto track, Instant addedAt) {
}
