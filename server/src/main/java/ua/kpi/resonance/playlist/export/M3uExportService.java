package ua.kpi.resonance.playlist.export;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.catalog.Track;
import ua.kpi.resonance.media.AudioFileEntity;
import ua.kpi.resonance.media.MediaStorage;
import ua.kpi.resonance.media.format.AudioFormatDetector;
import ua.kpi.resonance.media.format.UnsupportedAudioFormatException;
import ua.kpi.resonance.playlist.Playlist;
import ua.kpi.resonance.playlist.PlaylistItem;
import ua.kpi.resonance.playlist.PlaylistItemRepository;
import ua.kpi.resonance.playlist.PlaylistService;

@Service
@Transactional(readOnly = true)
public class M3uExportService {

    private static final String UNKNOWN_ARTIST = "Невідомий виконавець";

    private final PlaylistService playlists;
    private final PlaylistItemRepository items;
    private final MediaStorage storage;

    public M3uExportService(PlaylistService playlists, PlaylistItemRepository items, MediaStorage storage) {
        this.playlists = playlists;
        this.items = items;
        this.storage = storage;
    }

    /** Builds the M3U text; each track is exported through its first audio file, and unreadable files are skipped. */
    public String export(UUID ownerId, UUID playlistId, String baseUrl) {
        Playlist playlist = playlists.requireOwned(ownerId, playlistId);
        List<String> lines = new ArrayList<>();
        lines.add("#EXTM3U");
        for (PlaylistItem item : items.findOrdered(playlist.getId())) {
            entry(item.getTrack(), baseUrl).ifPresent(lines::add);
        }
        return String.join("\n", lines) + "\n";
    }

    public String fileName(UUID ownerId, UUID playlistId) {
        return playlists.requireOwned(ownerId, playlistId).getTitle() + ".m3u";
    }

    private Optional<String> entry(Track track, String baseUrl) {
        if (track.getFiles().isEmpty()) {
            return Optional.empty();
        }
        AudioFileEntity file = track.getFiles().get(0);
        Path path = storage.resolve(file.getStoragePath());
        if (!Files.isRegularFile(path)) {
            return Optional.empty();
        }
        String artists = track.getArtists().stream().map(a -> singleLine(a.getName()))
                .collect(Collectors.joining(", "));
        String url = baseUrl + "/api/stream/" + file.getId();
        try {
            return Optional.of(AudioFormatDetector.detect(path).accept(new M3uEntryVisitor(
                    singleLine(track.getTitle()), artists.isEmpty() ? UNKNOWN_ARTIST : artists, url)));
        } catch (UnsupportedAudioFormatException e) {
            return Optional.empty();
        }
    }

    /** A line break inside a tag would let a title inject extra M3U lines. */
    private static String singleLine(String text) {
        return text.replace('\r', ' ').replace('\n', ' ');
    }
}
