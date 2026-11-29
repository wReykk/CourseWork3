package ua.kpi.resonance.catalog;

import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import ua.kpi.resonance.catalog.dto.AlbumDto;
import ua.kpi.resonance.catalog.dto.ArtistDto;
import ua.kpi.resonance.catalog.dto.GenreDto;
import ua.kpi.resonance.catalog.dto.PageDto;
import ua.kpi.resonance.catalog.dto.SearchResultDto;
import ua.kpi.resonance.catalog.dto.TrackDto;
import ua.kpi.resonance.common.security.CurrentUser;

@RestController
public class CatalogController {

    private final CatalogService catalog;

    public CatalogController(CatalogService catalog) {
        this.catalog = catalog;
    }

    @GetMapping("/api/tracks")
    public PageDto<TrackDto> tracks(@RequestParam(required = false) UUID genre,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "50") int size,
            @AuthenticationPrincipal CurrentUser me) {
        return catalog.listTracks(genre, page, size, me.id());
    }

    @GetMapping("/api/tracks/{id}")
    public TrackDto track(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser me) {
        return catalog.getTrack(id, me.id());
    }

    @GetMapping("/api/albums")
    public PageDto<AlbumDto> albums(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return catalog.listAlbums(page, size);
    }

    @GetMapping("/api/albums/{id}")
    public AlbumDto album(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser me) {
        return catalog.getAlbum(id, me.id());
    }

    @GetMapping("/api/artists")
    public PageDto<ArtistDto> artists(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return catalog.listArtists(page, size);
    }

    @GetMapping("/api/artists/{id}")
    public ArtistDto artist(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser me) {
        return catalog.getArtist(id, me.id());
    }

    @GetMapping("/api/genres")
    public List<GenreDto> genres() {
        return catalog.listGenres();
    }

    @GetMapping("/api/search")
    public SearchResultDto search(@RequestParam(name = "q", defaultValue = "") String q,
            @AuthenticationPrincipal CurrentUser me) {
        return catalog.search(q, me.id());
    }
}
