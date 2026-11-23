package ua.kpi.resonance.admin;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.media.AudioFileEntity;
import ua.kpi.resonance.media.AudioFileRepository;
import ua.kpi.resonance.media.MediaStorage;
import ua.kpi.resonance.media.analysis.FormatStatistics;
import ua.kpi.resonance.media.analysis.FormatStatisticsVisitor;
import ua.kpi.resonance.media.format.AudioFormatDetector;
import ua.kpi.resonance.media.format.UnsupportedAudioFormatException;

/** Runs the statistics visitor over every stored audio file. */
@Service
public class FormatStatsService {

    private static final Logger log = LoggerFactory.getLogger(FormatStatsService.class);

    private final AudioFileRepository audioFiles;
    private final MediaStorage storage;

    public FormatStatsService(AudioFileRepository audioFiles, MediaStorage storage) {
        this.audioFiles = audioFiles;
        this.storage = storage;
    }

    @Transactional(readOnly = true)
    public FormatStatistics formats() {
        FormatStatisticsVisitor visitor = new FormatStatisticsVisitor();
        for (AudioFileEntity file : audioFiles.findAll()) {
            try {
                AudioFormatDetector.detect(storage.resolve(file.getStoragePath())).accept(visitor);
            } catch (UnsupportedAudioFormatException e) {
                log.warn("Statistics skipped unreadable file {}", file.getStoragePath());
            }
        }
        return visitor.result();
    }
}
