package ua.kpi.resonance.streaming;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.UUID;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import ua.kpi.resonance.catalog.Album;
import ua.kpi.resonance.catalog.AlbumRepository;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.media.MediaStorage;

@RestController
public class CoverController {

    private final AlbumRepository albums;
    private final MediaStorage storage;

    public CoverController(AlbumRepository albums, MediaStorage storage) {
        this.albums = albums;
        this.storage = storage;
    }

    @GetMapping("/api/covers/{albumId}")
    ResponseEntity<Resource> cover(@PathVariable UUID albumId) {
        Album album = albums.findById(albumId).orElseThrow(() -> ApiException.notFound("Обкладинку"));
        if (album.getCoverPath() == null) {
            throw ApiException.notFound("Обкладинку");
        }
        Path path = storage.resolve(album.getCoverPath());
        if (!Files.isRegularFile(path)) {
            throw ApiException.notFound("Обкладинку");
        }
        MediaType type = path.toString().toLowerCase().endsWith(".png") ? MediaType.IMAGE_PNG : MediaType.IMAGE_JPEG;
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofDays(1)))
                .contentType(type)
                .body(new FileSystemResource(path));
    }
}
