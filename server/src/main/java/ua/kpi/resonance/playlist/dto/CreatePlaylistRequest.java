package ua.kpi.resonance.playlist.dto;

import jakarta.validation.constraints.Size;

public record CreatePlaylistRequest(@Size(max = 100) String title, @Size(max = 1000) String description) {
}
