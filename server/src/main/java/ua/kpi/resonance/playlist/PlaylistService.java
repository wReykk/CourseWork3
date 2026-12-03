package ua.kpi.resonance.playlist;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.catalog.CatalogService;
import ua.kpi.resonance.catalog.Track;
import ua.kpi.resonance.catalog.TrackRepository;
import ua.kpi.resonance.catalog.dto.TrackDto;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.playlist.dto.CreatePlaylistRequest;
import ua.kpi.resonance.playlist.dto.ItemOperation;
import ua.kpi.resonance.playlist.dto.ItemOperationsRequest;
import ua.kpi.resonance.playlist.dto.PlaylistDto;
import ua.kpi.resonance.playlist.dto.PlaylistItemDto;
import ua.kpi.resonance.playlist.dto.PlaylistSummaryDto;
import ua.kpi.resonance.playlist.dto.UpdatePlaylistRequest;

@Service
@Transactional
public class PlaylistService {

    private final PlaylistRepository playlists;
    private final PlaylistItemRepository items;
    private final TrackRepository tracks;
    private final CatalogService catalog;

    public PlaylistService(PlaylistRepository playlists, PlaylistItemRepository items, TrackRepository tracks,
            CatalogService catalog) {
        this.playlists = playlists;
        this.items = items;
        this.tracks = tracks;
        this.catalog = catalog;
    }

    @Transactional(readOnly = true)
    public List<PlaylistSummaryDto> list(UUID ownerId) {
        List<Playlist> mine = playlists.findByOwnerIdOrderByUpdatedAtDesc(ownerId);
        Map<UUID, Integer> counts = new HashMap<>();
        if (!mine.isEmpty()) {
            for (Object[] row : items.countByPlaylist(mine.stream().map(Playlist::getId).toList())) {
                counts.put((UUID) row[0], ((Number) row[1]).intValue());
            }
        }
        return mine.stream()
                .map(p -> new PlaylistSummaryDto(p.getId(), p.getTitle(), coverUrl(p),
                        counts.getOrDefault(p.getId(), 0), p.getVersion(), p.getUpdatedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public PlaylistDto get(UUID ownerId, UUID playlistId) {
        Playlist playlist = requireOwned(ownerId, playlistId);
        return toDto(playlist, items.findOrdered(playlistId), ownerId);
    }

    public PlaylistDto create(UUID ownerId, CreatePlaylistRequest req) {
        return createWithTracks(ownerId, req.title(), req.description(), List.of());
    }

    /** Creates a playlist already filled with {@code tracks} in this order (used by M3U import). */
    public PlaylistDto createWithTracks(UUID ownerId, String title, List<Track> tracks) {
        return createWithTracks(ownerId, title, null, tracks);
    }

    private PlaylistDto createWithTracks(UUID ownerId, String title, String description, List<Track> tracks) {
        String name = title == null ? "" : title.strip();
        if (name.isEmpty()) {
            name = "Мій плейлист №" + (playlists.countByOwnerId(ownerId) + 1);
        }
        Playlist playlist = playlists.saveAndFlush(new Playlist(ownerId, name, description));
        List<PlaylistItem> created = new ArrayList<>();
        for (int i = 0; i < tracks.size(); i++) {
            created.add(new PlaylistItem(playlist.getId(), tracks.get(i), i));
        }
        items.saveAll(created);
        return toDto(playlist, created, ownerId);
    }

    public PlaylistDto update(UUID ownerId, UUID playlistId, UpdatePlaylistRequest req) {
        Playlist playlist = requireOwned(ownerId, playlistId);
        checkVersion(playlist, req.version());
        if (req.title() != null) {
            String title = req.title().strip();
            if (title.isEmpty()) {
                throw ApiException.badRequest("Назва плейлиста не може бути порожньою");
            }
            playlist.setTitle(title);
        }
        if (req.description() != null) {
            playlist.setDescription(req.description());
        }
        if (req.isPublic() != null) {
            playlist.setPublic(req.isPublic());
        }
        playlist.touch();
        playlists.saveAndFlush(playlist);
        return toDto(playlist, items.findOrdered(playlistId), ownerId);
    }

    public void delete(UUID ownerId, UUID playlistId) {
        playlists.delete(requireOwned(ownerId, playlistId));
    }

    /**
     * Applies all operations to an in-memory copy of the list first; the database is touched only when every
     * operation was valid, so a failing batch changes nothing.
     */
    public PlaylistDto applyOperations(UUID ownerId, UUID playlistId, ItemOperationsRequest req) {
        Playlist playlist = requireOwned(ownerId, playlistId);
        checkVersion(playlist, req.version());
        if (req.operations() == null) {
            throw ApiException.badRequest("Список операцій обов'язковий");
        }
        List<PlaylistItem> working = new ArrayList<>(items.findOrdered(playlistId));
        List<PlaylistItem> created = new ArrayList<>();
        List<PlaylistItem> removed = new ArrayList<>();

        for (ItemOperation op : req.operations()) {
            switch (op) {
                case ItemOperation.Add add -> {
                    int at = add.position() == null ? working.size() : add.position();
                    requirePosition(at, working.size());
                    PlaylistItem item = newItem(playlistId, add, at);
                    working.add(at, item);
                    created.add(item);
                }
                case ItemOperation.Remove remove -> {
                    PlaylistItem item = find(working, remove.itemId());
                    working.remove(item);
                    removed.add(item);
                }
                case ItemOperation.Move move -> {
                    PlaylistItem item = find(working, move.itemId());
                    requirePosition(move.toPosition(), working.size() - 1);
                    working.remove(item);
                    working.add(move.toPosition(), item);
                }
            }
        }

        for (int i = 0; i < working.size(); i++) {
            working.get(i).setPosition(i);
        }
        removed.removeAll(created);
        items.saveAll(created);
        items.deleteAll(removed);
        playlist.touch();
        playlists.saveAndFlush(playlist);
        return toDto(playlist, working, ownerId);
    }

    /**
     * Used before a track leaves the catalog: its entries disappear from every playlist, the remaining items
     * are renumbered {@code 0..n-1} and each affected playlist gets a new version, so clients holding the old
     * one see a conflict instead of acting on positions that no longer exist.
     */
    public void removeTrackEverywhere(UUID trackId) {
        for (UUID playlistId : items.findPlaylistIdsContaining(trackId)) {
            List<PlaylistItem> kept = new ArrayList<>();
            List<PlaylistItem> removed = new ArrayList<>();
            for (PlaylistItem item : items.findOrdered(playlistId)) {
                boolean gone = item.getTrack() != null && item.getTrack().getId().equals(trackId);
                (gone ? removed : kept).add(item);
            }
            items.deleteAll(removed);
            for (int i = 0; i < kept.size(); i++) {
                kept.get(i).setPosition(i);
            }
            Playlist playlist = playlists.findById(playlistId).orElseThrow();
            playlist.touch();
            playlists.saveAndFlush(playlist);
        }
    }

    /** A foreign playlist is reported as missing, so its existence is not revealed. */
    public Playlist requireOwned(UUID ownerId, UUID playlistId) {
        return playlists.findByIdAndOwnerId(playlistId, ownerId)
                .orElseThrow(() -> ApiException.notFound("Плейлист"));
    }

    private static void checkVersion(Playlist playlist, long version) {
        if (playlist.getVersion() != version) {
            throw ApiException.versionConflict();
        }
    }

    private static void requirePosition(int position, int max) {
        if (position < 0 || position > max) {
            throw ApiException.badRequest("Позиція поза межами плейлиста");
        }
    }

    /** A catalog track or a local file — exactly one of them. */
    private PlaylistItem newItem(UUID playlistId, ItemOperation.Add add, int at) {
        if ((add.trackId() == null) == (add.local() == null)) {
            throw ApiException.badRequest("Потрібен або trackId, або local");
        }
        if (add.local() != null) {
            if (add.local().path() == null || add.local().path().isBlank()) {
                throw ApiException.badRequest("Шлях до локального файлу не може бути порожнім");
            }
            return new PlaylistItem(playlistId, add.local(), at);
        }
        Track track = tracks.findById(add.trackId()).orElseThrow(() -> ApiException.badRequest("Трек не знайдено"));
        return new PlaylistItem(playlistId, track, at);
    }

    private static PlaylistItem find(List<PlaylistItem> list, UUID itemId) {
        return list.stream()
                .filter(i -> i.getId() != null && i.getId().equals(itemId))
                .findFirst()
                .orElseThrow(() -> ApiException.badRequest("Елемент плейлиста не знайдено"));
    }

    private PlaylistDto toDto(Playlist playlist, List<PlaylistItem> ordered, UUID userId) {
        List<Track> distinct = ordered.stream().map(PlaylistItem::getTrack).filter(Objects::nonNull).distinct()
                .toList();
        Map<UUID, TrackDto> dtos = new LinkedHashMap<>();
        for (TrackDto dto : catalog.describeAll(distinct, userId)) {
            dtos.put(dto.id(), dto);
        }
        List<PlaylistItemDto> itemDtos = ordered.stream()
                .map(i -> new PlaylistItemDto(i.getId(), i.getPosition(),
                        i.getTrack() == null ? null : dtos.get(i.getTrack().getId()), i.getLocal(), i.getAddedAt()))
                .toList();
        int total = itemDtos.stream()
                .mapToInt(i -> i.track() != null ? i.track().durationSec() : i.local().durationSec())
                .sum();
        return new PlaylistDto(playlist.getId(), playlist.getTitle(), playlist.getDescription(),
                playlist.isPublic(), playlist.getVersion(), playlist.getUpdatedAt(), itemDtos, total);
    }

    private static String coverUrl(Playlist p) {
        return p.getCoverPath() == null ? null : "/api/playlists/" + p.getId() + "/cover";
    }
}
