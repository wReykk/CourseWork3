package ua.kpi.resonance.catalog.dto;

import java.util.List;
import java.util.UUID;

/** {@code tracks} is filled only for a single album; list responses leave it empty. */
public record AlbumDto(UUID id, String title, Integer releaseYear, String coverUrl, List<ArtistRef> artists,
        List<TrackDto> tracks) {
}
