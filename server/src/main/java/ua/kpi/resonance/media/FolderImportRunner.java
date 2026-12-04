package ua.kpi.resonance.media;

import java.nio.file.Files;
import java.nio.file.Path;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * Fills the demo catalog at startup: {@code --resonance.import-dir=<folder>} imports every audio file in it. A
 * folder that does not exist is reported in the log and skipped, so a typo does not stop the server.
 */
@Component
@ConditionalOnProperty("resonance.import-dir")
public class FolderImportRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(FolderImportRunner.class);

    private final TrackImportService importer;
    private final Path dir;

    public FolderImportRunner(TrackImportService importer, @Value("${resonance.import-dir}") Path dir) {
        this.importer = importer;
        this.dir = dir;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!Files.isDirectory(dir)) {
            log.warn("Folder import skipped: {} is not an existing folder", dir.toAbsolutePath());
            return;
        }
        ImportResult result = importer.importFolder(dir);
        log.info("Folder import from {}: imported {}, skipped {} {}", dir, result.imported().size(),
                result.skipped().size(), result.skipped());
    }
}
