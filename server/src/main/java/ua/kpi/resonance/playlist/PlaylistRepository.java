package ua.kpi.resonance.playlist;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlaylistRepository extends JpaRepository<Playlist, UUID> {

    Optional<Playlist> findByIdAndOwnerId(UUID id, UUID ownerId);

    List<Playlist> findByOwnerIdOrderByUpdatedAtDesc(UUID ownerId);

    long countByOwnerId(UUID ownerId);
}
