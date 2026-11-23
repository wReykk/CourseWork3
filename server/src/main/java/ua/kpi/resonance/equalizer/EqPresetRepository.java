package ua.kpi.resonance.equalizer;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EqPresetRepository extends JpaRepository<EqPreset, UUID> {

    /** Built-in presets first, then the user's own ones; both groups sorted by name. */
    @Query("SELECT p FROM EqPreset p WHERE p.ownerId IS NULL OR p.ownerId = :ownerId "
            + "ORDER BY p.builtIn DESC, p.name, p.id")
    List<EqPreset> findVisibleTo(@Param("ownerId") UUID ownerId);

    boolean existsByOwnerIdAndName(UUID ownerId, String name);

    boolean existsByOwnerIdAndNameAndIdNot(UUID ownerId, String name, UUID id);
}
