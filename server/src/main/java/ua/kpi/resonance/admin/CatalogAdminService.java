package ua.kpi.resonance.admin;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import ua.kpi.resonance.admin.dto.AlbumUpdateRequest;
import ua.kpi.resonance.admin.dto.ArtistUpdateRequest;
import ua.kpi.resonance.admin.dto.TrackUpdateRequest;
import ua.kpi.resonance.catalog.Album;
import ua.kpi.resonance.catalog.AlbumRepository;
import ua.kpi.resonance.catalog.Artist;
import ua.kpi.resonance.catalog.ArtistRepository;
import ua.kpi.resonance.catalog.CatalogLookups;
import ua.kpi.resonance.catalog.CatalogService;
import ua.kpi.resonance.catalog.Track;
import ua.kpi.resonance.catalog.TrackRepository;
import ua.kpi.resonance.catalog.dto.AlbumDto;
import ua.kpi.resonance.catalog.dto.ArtistDto;
import ua.kpi.resonance.catalog.dto.TrackDto;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.media.AudioFileEntity;
import ua.kpi.resonance.media.AudioFileRepository;
import ua.kpi.resonance.media.MediaStorage;
import ua.kpi.resonance.playlist.PlaylistService;

/** Administrator edits of catalog metadata (ФВ-08) and track removal. */
@Service
@Transactional
public class CatalogAdminService {

    private final TrackRepository tracks;
    private final AlbumRepository albums;
    private final ArtistRepository artists;
    private final CatalogLookups lookups;
    private final CatalogService catalog;
    private final PlaylistService playlists;
    private final MediaStorage storage;
    private final AudioFileRepository audioFiles;

    public CatalogAdminService(TrackRepository tracks, AlbumRepository albums, ArtistRepository artists,
            CatalogLookups lookups, CatalogService catalog, PlaylistService playlists, MediaStorage storage,
            AudioFileRepository audioFiles) {
        this.tracks = tracks;
        this.albums = albums;
        this.artists = artists;
        this.lookups = lookups;
        this.catalog = catalog;
        this.playlists = playlists;
        this.storage = storage;
        this.audioFiles = audioFiles;
    }

    public TrackDto updateTrack(UUID adminId, UUID trackId, TrackUpdateRequest req) {
        Track track = tracks.findById(trackId).orElseThrow(() -> ApiException.notFound("Трек"));
        if (req.title() != null) {
            track.setTitle(required(req.title(), "Назва треку"));
        }
        if (req.trackNumber() != null) {
            track.setTrackNumber(req.trackNumber());
        }
        if (req.artists() != null) {
            List<Artist> ordered = new ArrayList<>();
            for (String name : req.artists()) {
                Artist artist = lookups.artist(required(name, "Ім'я виконавця"));
                if (!ordered.contains(artist)) {
                    ordered.add(artist);
                }
            }
            track.getArtists().clear();
            track.getArtists().addAll(ordered);
        }
        if (req.genres() != null) {
            track.getGenres().clear();
            req.genres().forEach(name -> track.getGenres().add(lookups.genre(required(name, "Назва жанру"))));
        }
        tracks.saveAndFlush(track);
        return catalog.describeAll(List.of(track), adminId).get(0);
    }

    public AlbumDto updateAlbum(UUID adminId, UUID albumId, AlbumUpdateRequest req) {
        Album album = albums.findById(albumId).orElseThrow(() -> ApiException.notFound("Альбом"));
        if (req.title() != null) {
            album.setTitle(required(req.title(), "Назва альбому"));
        }
        if (req.releaseYear() != null) {
            album.setReleaseYear(req.releaseYear());
        }
        albums.saveAndFlush(album);
        return catalog.getAlbum(albumId, adminId);
    }

    public ArtistDto updateArtist(UUID adminId, UUID artistId, ArtistUpdateRequest req) {
        Artist artist = artists.findById(artistId).orElseThrow(() -> ApiException.notFound("Виконавця"));
        if (req.name() != null) {
            String name = required(req.name(), "Ім'я виконавця");
            if (artists.existsByNameIgnoreCaseAndIdNot(name, artistId)) {
                throw ApiException.conflict("ARTIST_NAME_TAKEN", "Виконавець з таким ім'ям уже існує");
            }
            artist.setName(name);
        }
        if (req.bio() != null) {
            artist.setBio(req.bio().isBlank() ? null : req.bio().strip());
        }
        artists.saveAndFlush(artist);
        return catalog.getArtist(artistId, adminId);
    }

    /**
     * Removes the track, its playlist entries (playlists are renumbered and get a new version), likes and
     * history. An album or artist left without tracks goes too, so the catalog shows no empty pages. Audio
     * files and the cover of a removed album are deleted from disk only after the database change commits.
     */
    public void deleteTrack(UUID trackId) {
        Track track = tracks.findById(trackId).orElseThrow(() -> ApiException.notFound("Трек"));
        List<String> paths = new ArrayList<>(track.getFiles().stream().map(AudioFileEntity::getStoragePath).toList());
        Album album = track.getAlbum();
        Set<Artist> involved = new LinkedHashSet<>(track.getArtists());
        if (album != null) {
            involved.addAll(album.getArtists());
        }
        playlists.removeTrackEverywhere(trackId);
        // The files are loaded into the session; delete them explicitly so none points at a removed track.
        audioFiles.deleteAll(track.getFiles());
        tracks.delete(track);
        tracks.flush();
        if (album != null && !tracks.existsByAlbum_Id(album.getId())) {
            if (album.getCoverPath() != null) {
                paths.add(album.getCoverPath());
            }
            albums.delete(album);
            albums.flush();
        }
        for (Artist artist : involved) {
            if (!tracks.existsByArtists_Id(artist.getId()) && !albums.existsByArtists_Id(artist.getId())) {
                artists.delete(artist);
            }
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                paths.forEach(storage::delete);
            }
        });
    }

    private static String required(String value, String what) {
        String stripped = value.strip();
        if (stripped.isEmpty()) {
            throw ApiException.badRequest("Поле «" + what + "» не може бути порожнім");
        }
        return stripped;
    }
}
