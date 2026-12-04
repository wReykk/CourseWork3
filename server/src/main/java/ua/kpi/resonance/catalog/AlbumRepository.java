package ua.kpi.resonance.catalog;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AlbumRepository extends JpaRepository<Album, UUID> {

    Optional<Album> findByTitleAndArtists_Name(String title, String artistName);

    Optional<Album> findFirstByTitleIgnoreCaseAndArtists_NameIgnoreCase(String title, String artistName);

    List<Album> findByArtists_IdOrderByReleaseYearDescTitleAsc(UUID artistId);

    List<Album> findByIdIn(Collection<UUID> ids);

    boolean existsByArtists_Id(UUID artistId);
}
