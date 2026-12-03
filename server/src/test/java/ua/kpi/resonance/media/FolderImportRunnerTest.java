package ua.kpi.resonance.media;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class FolderImportRunnerTest {

    @TempDir
    Path tmp;

    @Test
    void missingFolderIsSkippedAndStartupGoesOn() {
        TrackImportService importer = mock(TrackImportService.class);
        FolderImportRunner runner = new FolderImportRunner(importer, tmp.resolve("no-such-folder"));

        assertThatCode(() -> runner.run(null)).doesNotThrowAnyException();
        verify(importer, never()).importFolder(any());
    }

    @Test
    void existingFolderIsImported() {
        TrackImportService importer = mock(TrackImportService.class);
        when(importer.importFolder(tmp)).thenReturn(new ImportResult(List.of(), List.of()));

        new FolderImportRunner(importer, tmp).run(null);

        verify(importer).importFolder(tmp);
    }
}
