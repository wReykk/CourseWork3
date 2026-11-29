package ua.kpi.resonance.media;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AudioFileRepository extends JpaRepository<AudioFileEntity, UUID> {
}
