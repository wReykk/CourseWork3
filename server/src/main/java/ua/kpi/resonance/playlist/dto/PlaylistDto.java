package ua.kpi.resonance.playlist.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record PlaylistDto(UUID id, String title, String description, boolean isPublic, long version,
        Instant updatedAt, List<PlaylistItemDto> items, int totalDurationSec) {
}
