package ua.kpi.resonance.streaming;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpRange;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.media.AudioFileEntity;
import ua.kpi.resonance.media.AudioFileRepository;
import ua.kpi.resonance.media.MediaStorage;

@RestController
public class StreamController {

    private final AudioFileRepository audioFiles;
    private final MediaStorage storage;

    public StreamController(AudioFileRepository audioFiles, MediaStorage storage) {
        this.audioFiles = audioFiles;
        this.storage = storage;
    }

    /** Spring MVC slices the {@link Resource} itself when the request has a Range header (206). */
    @GetMapping("/api/stream/{audioFileId}")
    ResponseEntity<Resource> stream(@PathVariable UUID audioFileId, @RequestHeader HttpHeaders headers) {
        AudioFileEntity file = audioFiles.findById(audioFileId)
                .orElseThrow(() -> ApiException.notFound("Аудіофайл"));
        Path path = storage.resolve(file.getStoragePath());
        if (!Files.isRegularFile(path)) {
            throw ApiException.notFound("Аудіофайл");
        }
        checkSatisfiable(headers.getFirst(HttpHeaders.RANGE), sizeOf(path));
        return ResponseEntity.ok()
                .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                .contentType(MediaType.parseMediaType(file.getFormat().mimeType()))
                .body(new FileSystemResource(path));
    }

    /** The file on disk is what gets served, so its real length decides, not the size recorded at import. */
    private static long sizeOf(Path path) {
        try {
            return Files.size(path);
        } catch (IOException e) {
            throw ApiException.notFound("Аудіофайл");
        }
    }

    /** Spring answers an out-of-bounds range with an empty 416; checking first keeps our JSON error format. */
    private static void checkSatisfiable(String rangeHeader, long size) {
        if (rangeHeader == null) {
            return;
        }
        List<HttpRange> ranges;
        try {
            ranges = HttpRange.parseRanges(rangeHeader);
        } catch (IllegalArgumentException e) {
            throw ApiException.rangeNotSatisfiable();
        }
        for (HttpRange range : ranges) {
            if (range.getRangeStart(size) >= size) {
                throw ApiException.rangeNotSatisfiable();
            }
        }
    }
}
