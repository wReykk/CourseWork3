package ua.kpi.resonance.catalog;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface GenreRepository extends JpaRepository<Genre, UUID> {

    Optional<Genre> findByName(String name);

    Optional<Genre> findFirstByNameIgnoreCase(String name);

    List<Genre> findAllByOrderByNameAsc();

    /** Rows of {id, name, track count} for genres that have tracks, the biggest first. */
    @Query("select g.id, g.name, count(t) from Track t join t.genres g group by g.id, g.name "
            + "order by count(t) desc, g.name")
    List<Object[]> countTracksByGenre();
}
