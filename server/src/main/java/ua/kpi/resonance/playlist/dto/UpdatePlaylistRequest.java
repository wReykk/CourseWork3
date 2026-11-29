package ua.kpi.resonance.playlist.dto;

import jakarta.validation.constraints.Size;

/** Null fields are left unchanged. */
public record UpdatePlaylistRequest(@Size(min = 1, max = 100) String title, @Size(max = 1000) String description,
        Boolean isPublic, long version) {
}
