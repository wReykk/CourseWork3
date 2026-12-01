package ua.kpi.resonance.catalog;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ArtistRepository extends JpaRepository<Artist, UUID> {

    Optional<Artist> findByName(String name);

    Optional<Artist> findFirstByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, UUID id);

    List<Artist> findByIdIn(Collection<UUID> ids);
}
