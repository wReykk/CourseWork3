package ua.kpi.resonance.media;

import ua.kpi.resonance.media.format.AudioFormat;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AudioFileRepository extends JpaRepository<AudioFileEntity, UUID> {

    boolean existsByFormatAndSizeBytesAndTrack_TitleIgnoreCase(AudioFormat format, long sizeBytes, String title);
}
