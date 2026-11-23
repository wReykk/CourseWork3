package ua.kpi.resonance.playerstate;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlayerStateRepository extends JpaRepository<PlayerState, UUID> {
}
