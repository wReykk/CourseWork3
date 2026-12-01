package ua.kpi.resonance.playerstate;

import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Modifying;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlayerStateRepository extends JpaRepository<PlayerState, UUID> {

    /** Creates the default row if there is none; two first saves at once cannot collide on the primary key. */
    @Modifying
    @Query(value = "INSERT INTO player_states (user_id) VALUES (:userId) ON CONFLICT (user_id) DO NOTHING",
            nativeQuery = true)
    void insertIfAbsent(@Param("userId") UUID userId);
}
