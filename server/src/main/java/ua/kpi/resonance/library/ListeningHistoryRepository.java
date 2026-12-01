package ua.kpi.resonance.library;

import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ListeningHistoryRepository extends JpaRepository<ListeningHistoryEntry, UUID> {

    @EntityGraph(attributePaths = {"track", "track.album"})
    List<ListeningHistoryEntry> findByUserIdOrderByPlayedAtDescIdAsc(UUID userId, Pageable pageable);
}
