package ua.kpi.resonance.media.analysis;

import java.util.List;

public record TrackTags(
        String title,
        List<String> artists,
        String album,
        Integer year,
        Integer trackNumber,
        String genre,
        byte[] coverImage,
        String coverMime) {
}
