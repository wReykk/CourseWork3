package ua.kpi.resonance.playlist.m3uimport;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.catalog.Track;
import ua.kpi.resonance.catalog.TrackRepository;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.media.AudioFileEntity;
import ua.kpi.resonance.media.AudioFileRepository;
import ua.kpi.resonance.playlist.PlaylistService;
import ua.kpi.resonance.playlist.dto.PlaylistImportResult;

/**
 * Turns an M3U file into a new playlist. The file holds paths on someone's disk or URLs, not catalog ids, so each
 * entry is matched to a catalog track: by our own stream URL first (a playlist exported from Resonance comes back
 * unchanged), then by the "Artist - Title" label of {@code #EXTINF}, then by the file name. Unmatched entries are
 * returned in {@code skipped}.
 */
@Service
@Transactional
public class M3uImportService {

    private static final Pattern STREAM_URL = Pattern.compile(
            "/api/stream/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})");
    private static final String SEPARATOR = " - ";
    private static final int MAX_TITLE = 100;

    private final PlaylistService playlists;
    private final TrackRepository tracks;
    private final AudioFileRepository audioFiles;

    public M3uImportService(PlaylistService playlists, TrackRepository tracks, AudioFileRepository audioFiles) {
        this.playlists = playlists;
        this.tracks = tracks;
        this.audioFiles = audioFiles;
    }

    public PlaylistImportResult importPlaylist(UUID ownerId, byte[] content, String fileName, String title) {
        List<M3uParser.Entry> entries = M3uParser.parse(content);
        if (entries.isEmpty()) {
            throw ApiException.badRequest("Файл не містить жодного запису плейлиста");
        }
        List<Track> matched = new ArrayList<>();
        List<String> skipped = new ArrayList<>();
        for (M3uParser.Entry entry : entries) {
            match(entry).ifPresentOrElse(matched::add,
                    () -> skipped.add(entry.label() != null ? entry.label() : entry.location()));
        }
        return new PlaylistImportResult(playlists.createWithTracks(ownerId, chooseTitle(title, fileName), matched),
                skipped);
    }

    private Optional<Track> match(M3uParser.Entry entry) {
        Matcher url = STREAM_URL.matcher(entry.location());
        if (url.find()) {
            Optional<Track> byFile = audioFiles.findById(UUID.fromString(url.group(1))).map(AudioFileEntity::getTrack);
            if (byFile.isPresent()) {
                return byFile;
            }
        }
        if (entry.label() != null) {
            Optional<Track> byLabel = byArtistAndTitle(entry.label());
            if (byLabel.isPresent()) {
                return byLabel;
            }
        }
        return byArtistAndTitle(stem(entry.location()));
    }

    /** Accepts "Title" or "Artist - Title"; a whole-text title match wins, since titles may contain " - " too. */
    private Optional<Track> byArtistAndTitle(String text) {
        if (text.isBlank()) {
            return Optional.empty();
        }
        Optional<Track> whole = tracks.findByTitleIgnoreCaseOrderByPlayCountDesc(text.strip()).stream().findFirst();
        if (whole.isPresent()) {
            return whole;
        }
        int sep = text.indexOf(SEPARATOR);
        if (sep < 0) {
            return Optional.empty();
        }
        String artist = text.substring(0, sep).strip();
        List<Track> candidates = tracks.findByTitleIgnoreCaseOrderByPlayCountDesc(
                text.substring(sep + SEPARATOR.length()).strip());
        return candidates.stream()
                .filter(t -> t.getArtists().stream().anyMatch(a -> a.getName().equalsIgnoreCase(artist)))
                .findFirst()
                .or(() -> candidates.stream().findFirst());
    }

    /** File name without folders, query string and extension; works for Windows paths, Unix paths and URLs. */
    private static String stem(String location) {
        String name = location;
        int query = name.indexOf('?');
        if (query >= 0) {
            name = name.substring(0, query);
        }
        name = name.substring(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1);
        int dot = name.lastIndexOf('.');
        return dot > 0 ? name.substring(0, dot) : name;
    }

    private static String chooseTitle(String title, String fileName) {
        String chosen = title == null || title.isBlank() ? (fileName == null ? "" : stem(fileName)) : title;
        chosen = chosen.strip();
        return chosen.length() > MAX_TITLE ? chosen.substring(0, MAX_TITLE) : chosen;
    }
}
