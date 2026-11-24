package ua.kpi.resonance.library;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.catalog.CatalogService;
import ua.kpi.resonance.catalog.Track;
import ua.kpi.resonance.catalog.TrackRepository;
import ua.kpi.resonance.catalog.dto.PageDto;
import ua.kpi.resonance.catalog.dto.TrackDto;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.library.dto.HistoryEntryDto;
import ua.kpi.resonance.library.dto.RecordListenRequest;

@Service
@Transactional(readOnly = true)
public class LibraryService {

    static final int MAX_PAGE_SIZE = 100;
    static final int MAX_HISTORY_LIMIT = 200;
    /**
     * A play counts as a real listen after this many seconds, or half the track if it is shorter, but never
     * after zero seconds (a track of 0-1 s would otherwise count every skipped play).
     */
    static final int REAL_LISTEN_SEC = 30;

    private final LikedTrackRepository likes;
    private final ListeningHistoryRepository history;
    private final TrackRepository tracks;
    private final CatalogService catalog;

    public LibraryService(LikedTrackRepository likes, ListeningHistoryRepository history, TrackRepository tracks,
            CatalogService catalog) {
        this.likes = likes;
        this.history = history;
        this.tracks = tracks;
        this.catalog = catalog;
    }

    @Transactional
    public void like(UUID userId, UUID trackId) {
        requireTrack(trackId);
        likes.like(userId, trackId, Instant.now());
    }

    /** Idempotent and silent for unknown tracks: afterwards the track is not liked, which is what was asked. */
    @Transactional
    public void unlike(UUID userId, UUID trackId) {
        likes.unlike(userId, trackId);
    }

    public PageDto<TrackDto> likedTracks(UUID userId, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE));
        Page<Track> result = likes.findLikedTracks(userId, pageable);
        List<TrackDto> items = catalog.describeAll(result.getContent(), userId);
        return new PageDto<>(items, pageable.getPageNumber(), pageable.getPageSize(), result.getTotalElements());
    }

    @Transactional
    public void recordListen(UUID userId, RecordListenRequest request) {
        Track track = requireTrack(request.trackId());
        history.save(new ListeningHistoryEntry(userId, track, request.listenedSec()));
        int threshold = Math.max(1, Math.min(REAL_LISTEN_SEC, track.getDurationSec() / 2));
        if (request.listenedSec() >= threshold) {
            tracks.incrementPlayCount(track.getId());
        }
    }

    public List<HistoryEntryDto> history(UUID userId, int limit) {
        Pageable pageable = PageRequest.of(0, Math.min(Math.max(limit, 1), MAX_HISTORY_LIMIT));
        List<ListeningHistoryEntry> entries = history.findByUserIdOrderByPlayedAtDescIdAsc(userId, pageable);
        List<TrackDto> dtos = catalog.describeAll(entries.stream().map(ListeningHistoryEntry::getTrack).toList(),
                userId);
        return IntStream.range(0, entries.size())
                .mapToObj(i -> {
                    ListeningHistoryEntry e = entries.get(i);
                    return new HistoryEntryDto(e.getId(), dtos.get(i), e.getPlayedAt(), e.getListenedSec());
                })
                .toList();
    }

    private Track requireTrack(UUID trackId) {
        return tracks.findById(trackId).orElseThrow(() -> ApiException.notFound("Трек"));
    }
}
