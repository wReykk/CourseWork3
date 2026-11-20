package ua.kpi.resonance.catalog.dto;

import java.util.List;
import java.util.UUID;

public record TrackDto(UUID id, String title, List<ArtistRef> artists, AlbumRef album, Integer trackNumber,
        int durationSec, List<String> genres, List<AudioFileDto> files, boolean liked) {
}
