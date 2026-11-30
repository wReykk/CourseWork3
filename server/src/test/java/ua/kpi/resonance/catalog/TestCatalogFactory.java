package ua.kpi.resonance.catalog;

import jakarta.persistence.EntityManager;
import org.springframework.stereotype.Component;
import ua.kpi.resonance.media.AudioFileEntity;
import ua.kpi.resonance.media.AudioFileRepository;
import ua.kpi.resonance.media.format.AudioFormat;

/** Creates catalog rows for tests; no real audio file exists behind the fake storage path. */
@Component
public class TestCatalogFactory {

    private final ArtistRepository artists;
    private final AlbumRepository albums;
    private final GenreRepository genres;
    private final TrackRepository tracks;
    private final AudioFileRepository audioFiles;
    private final EntityManager em;

    public TestCatalogFactory(ArtistRepository artists, AlbumRepository albums, GenreRepository genres,
            TrackRepository tracks, AudioFileRepository audioFiles, EntityManager em) {
        this.artists = artists;
        this.albums = albums;
        this.genres = genres;
        this.tracks = tracks;
        this.audioFiles = audioFiles;
        this.em = em;
    }

    public Track track(String title, String artist, String album, AudioFormat fmt) {
        return create(title, artist, album, fmt, null, 180);
    }

    public Track track(String title, String artist, String album, AudioFormat fmt, int durationSec) {
        return create(title, artist, album, fmt, null, durationSec);
    }

    public Track trackInGenre(String title, String artist, String album, AudioFormat fmt, String genre) {
        return create(title, artist, album, fmt, genre, 180);
    }

    private Track create(String title, String artistName, String albumTitle, AudioFormat fmt, String genreName,
            int durationSec) {
        Artist artist = artists.findByName(artistName).orElseGet(() -> artists.save(new Artist(artistName, null)));
        Album album = albums.findByTitleAndArtists_Name(albumTitle, artistName).orElseGet(() -> {
            Album created = new Album(albumTitle, 2000, null);
            created.getArtists().add(artist);
            return albums.save(created);
        });
        Track track = new Track(title, album, 1, durationSec);
        track.getArtists().add(artist);
        if (genreName != null) {
            track.getGenres().add(genres.findByName(genreName).orElseGet(() -> genres.save(new Genre(genreName))));
        }
        tracks.save(track);
        audioFiles.save(new AudioFileEntity(track, fmt, fmt.name().toLowerCase(), 320, 44100, 1_000_000L,
                "fake/" + track.getId() + "." + fmt.extension()));
        em.flush();
        em.clear();
        return track;
    }
}
