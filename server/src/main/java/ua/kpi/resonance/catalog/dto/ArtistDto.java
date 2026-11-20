package ua.kpi.resonance.catalog.dto;

import java.util.List;
import java.util.UUID;

/** {@code albums} and {@code topTracks} are filled only for a single artist; list responses leave them empty. */
public record ArtistDto(UUID id, String name, String bio, List<AlbumRef> albums, List<TrackDto> topTracks) {
}
