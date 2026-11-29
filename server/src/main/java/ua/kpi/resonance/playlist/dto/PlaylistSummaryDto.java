package ua.kpi.resonance.playlist.dto;

import java.time.Instant;
import java.util.UUID;

public record PlaylistSummaryDto(UUID id, String title, String coverUrl, int trackCount, long version,
        Instant updatedAt) {
}
