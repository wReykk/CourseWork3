package ua.kpi.resonance.catalog;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.catalog.dto.AlbumDto;
import ua.kpi.resonance.catalog.dto.AlbumRef;
import ua.kpi.resonance.catalog.dto.ArtistDto;
import ua.kpi.resonance.catalog.dto.ArtistRef;
import ua.kpi.resonance.catalog.dto.AudioFileDto;
import ua.kpi.resonance.catalog.dto.GenreDto;
import ua.kpi.resonance.catalog.dto.PageDto;
import ua.kpi.resonance.catalog.dto.SearchResultDto;
import ua.kpi.resonance.catalog.dto.TrackDto;
import ua.kpi.resonance.common.ApiException;

@Service
@Transactional(readOnly = true)
public class CatalogService {

    static final int MAX_PAGE_SIZE = 100;
    private static final int MIN_QUERY_LENGTH = 2;

    private final TrackRepository tracks;
    private final AlbumRepository albums;
    private final ArtistRepository artists;
    private final GenreRepository genres;
    private final CatalogQueries queries;

    public CatalogService(TrackRepository tracks, AlbumRepository albums, ArtistRepository artists,
            GenreRepository genres, CatalogQueries queries) {
        this.tracks = tracks;
        this.albums = albums;
        this.artists = artists;
        this.genres = genres;
        this.queries = queries;
    }

    public PageDto<TrackDto> listTracks(UUID genreId, int page, int size, UUID userId) {
        Pageable pageable = pageable(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.asc("id")));
        Page<Track> result = genreId == null
                ? tracks.findAll(pageable)
                : tracks.findByGenres_Id(genreId, pageable);
        return new PageDto<>(trackDtos(result.getContent(), userId), page, pageable.getPageSize(),
                result.getTotalElements());
    }

    public TrackDto getTrack(UUID id, UUID userId) {
        Track track = tracks.findById(id).orElseThrow(() -> ApiException.notFound("Трек"));
        return trackDtos(List.of(track), userId).get(0);
    }

    public PageDto<AlbumDto> listAlbums(int page, int size) {
        Pageable pageable = pageable(page, size, Sort.by("title", "id"));
        Page<Album> result = albums.findAll(pageable);
        List<AlbumDto> items = result.getContent().stream().map(a -> albumDto(a, List.of())).toList();
        return new PageDto<>(items, page, pageable.getPageSize(), result.getTotalElements());
    }

    public AlbumDto getAlbum(UUID id, UUID userId) {
        Album album = albums.findById(id).orElseThrow(() -> ApiException.notFound("Альбом"));
        List<TrackDto> albumTracks = trackDtos(tracks.findByAlbum_IdOrderByTrackNumberAscTitleAsc(id), userId);
        return albumDto(album, albumTracks);
    }

    public PageDto<ArtistDto> listArtists(int page, int size) {
        Pageable pageable = pageable(page, size, Sort.by("name", "id"));
        Page<Artist> result = artists.findAll(pageable);
        List<ArtistDto> items = result.getContent().stream()
                .map(a -> new ArtistDto(a.getId(), a.getName(), a.getBio(), List.of(), List.of()))
                .toList();
        return new PageDto<>(items, page, pageable.getPageSize(), result.getTotalElements());
    }

    public ArtistDto getArtist(UUID id, UUID userId) {
        Artist artist = artists.findById(id).orElseThrow(() -> ApiException.notFound("Виконавця"));
        List<AlbumRef> albumRefs = albums.findByArtists_IdOrderByReleaseYearDescTitleAsc(id).stream()
                .map(CatalogService::albumRef)
                .toList();
        List<TrackDto> top = trackDtos(tracks.findTop10ByArtists_IdOrderByPlayCountDescTitleAsc(id), userId);
        return new ArtistDto(artist.getId(), artist.getName(), artist.getBio(), albumRefs, top);
    }

    public List<GenreDto> listGenres() {
        return genres.countTracksByGenre().stream()
                .map(row -> new GenreDto((UUID) row[0], (String) row[1], ((Number) row[2]).intValue()))
                .toList();
    }

    public SearchResultDto search(String query, UUID userId) {
        String q = query == null ? "" : query.strip();
        if (q.codePointCount(0, q.length()) < MIN_QUERY_LENGTH) {
            return new SearchResultDto(List.of(), List.of(), List.of());
        }
        List<UUID> trackIds = queries.searchTrackIds(q, 20);
        List<Track> foundTracks = ordered(trackIds, tracks.findByIdIn(trackIds), Track::getId);
        List<UUID> artistIds = queries.searchArtistIds(q, 10);
        List<ArtistRef> foundArtists = ordered(artistIds, artists.findByIdIn(artistIds), Artist::getId).stream()
                .map(a -> new ArtistRef(a.getId(), a.getName()))
                .toList();
        List<UUID> albumIds = queries.searchAlbumIds(q, 10);
        List<AlbumRef> foundAlbums = ordered(albumIds, albums.findByIdIn(albumIds), Album::getId).stream()
                .map(CatalogService::albumRef)
                .toList();
        return new SearchResultDto(trackDtos(foundTracks, userId), foundArtists, foundAlbums);
    }

    /** Maps a freshly created track (not liked by anyone yet) to its API representation. */
    public TrackDto describe(Track track) {
        return trackDto(track, false);
    }

    /** Maps tracks to their API representation for one user with a single batched "liked" lookup. */
    public List<TrackDto> describeAll(List<Track> list, UUID userId) {
        return trackDtos(list, userId);
    }

    private static Pageable pageable(int page, int size, Sort sort) {
        return PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE), sort);
    }

    /** Entities come back from the database unordered; restore the ranking the search query produced. */
    private static <T> List<T> ordered(List<UUID> ids, List<T> entities, Function<T, UUID> idOf) {
        Map<UUID, T> byId = entities.stream().collect(Collectors.toMap(idOf, Function.identity()));
        return ids.stream().map(byId::get).toList();
    }

    private List<TrackDto> trackDtos(List<Track> list, UUID userId) {
        Set<UUID> liked = queries.likedAmong(userId, list.stream().map(Track::getId).toList());
        return list.stream().map(t -> trackDto(t, liked.contains(t.getId()))).toList();
    }

    private static TrackDto trackDto(Track t, boolean liked) {
        List<ArtistRef> artistRefs = t.getArtists().stream().map(a -> new ArtistRef(a.getId(), a.getName())).toList();
        List<String> genreNames = t.getGenres().stream().map(Genre::getName).sorted().toList();
        List<AudioFileDto> files = t.getFiles().stream()
                .map(f -> new AudioFileDto(f.getId(), f.getFormat(), f.getCodec(), f.getBitrateKbps(),
                        f.getSampleRateHz(), f.getSizeBytes()))
                .toList();
        AlbumRef album = t.getAlbum() == null ? null : albumRef(t.getAlbum());
        return new TrackDto(t.getId(), t.getTitle(), artistRefs, album, t.getTrackNumber(), t.getDurationSec(),
                genreNames, files, liked);
    }

    private static AlbumDto albumDto(Album a, List<TrackDto> albumTracks) {
        List<ArtistRef> refs = a.getArtists().stream().map(x -> new ArtistRef(x.getId(), x.getName())).toList();
        return new AlbumDto(a.getId(), a.getTitle(), a.getReleaseYear(), coverUrl(a), refs, albumTracks);
    }

    private static AlbumRef albumRef(Album a) {
        return new AlbumRef(a.getId(), a.getTitle(), coverUrl(a));
    }

    private static String coverUrl(Album a) {
        return a.getCoverPath() == null ? null : "/api/covers/" + a.getId();
    }
}
