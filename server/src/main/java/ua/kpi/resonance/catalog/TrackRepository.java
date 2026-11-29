package ua.kpi.resonance.catalog;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TrackRepository extends JpaRepository<Track, UUID> {

    @Override
    @EntityGraph(attributePaths = "album")
    Page<Track> findAll(Pageable pageable);

    @EntityGraph(attributePaths = "album")
    Page<Track> findByGenres_Id(UUID genreId, Pageable pageable);

    @EntityGraph(attributePaths = "album")
    List<Track> findByIdIn(Collection<UUID> ids);

    @EntityGraph(attributePaths = "album")
    List<Track> findByAlbum_IdOrderByTrackNumberAscTitleAsc(UUID albumId);

    @EntityGraph(attributePaths = "album")
    List<Track> findTop10ByArtists_IdOrderByPlayCountDescTitleAsc(UUID artistId);
}
