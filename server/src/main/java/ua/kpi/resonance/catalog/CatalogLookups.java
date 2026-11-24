package ua.kpi.resonance.catalog;

import org.springframework.stereotype.Component;

/**
 * Finds an artist or genre by name ignoring case, or creates it. Shared by the importer and the admin editor,
 * so "Rock" from a tag and "rock" typed by an admin end up as one genre.
 */
@Component
public class CatalogLookups {

    private final ArtistRepository artists;
    private final GenreRepository genres;

    public CatalogLookups(ArtistRepository artists, GenreRepository genres) {
        this.artists = artists;
        this.genres = genres;
    }

    public Artist artist(String name) {
        return artists.findFirstByNameIgnoreCase(name).orElseGet(() -> artists.save(new Artist(name, null)));
    }

    public Genre genre(String name) {
        return genres.findFirstByNameIgnoreCase(name).orElseGet(() -> genres.save(new Genre(name)));
    }
}
