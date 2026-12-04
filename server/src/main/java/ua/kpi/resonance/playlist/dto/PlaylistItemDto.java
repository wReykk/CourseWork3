package ua.kpi.resonance.playlist.dto;

import java.time.Instant;
import java.util.UUID;
import ua.kpi.resonance.catalog.dto.TrackDto;

/** Exactly one of {@code track} (a catalog track) and {@code local} (a file of the owner's computer) is set. */
public record PlaylistItemDto(UUID id, int position, TrackDto track, LocalItemDto local, Instant addedAt) {
}
