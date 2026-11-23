package ua.kpi.resonance.media;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;
import org.springframework.stereotype.Component;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.common.ResonanceProperties;
import ua.kpi.resonance.media.format.AudioFormat;

/** Files on disk under {@code resonance.storage-dir}; the database stores paths relative to it. */
@Component
public class MediaStorage {

    private final Path root;

    public MediaStorage(ResonanceProperties props) {
        this.root = props.storageDir().toAbsolutePath().normalize();
    }

    /** Returns the path relative to the storage directory. */
    public String saveAudio(InputStream in, AudioFormat format) {
        return save("audio", format.extension(), in);
    }

    /** Returns the path relative to the storage directory. */
    public String saveCover(byte[] data, String mime) {
        String extension = "image/png".equalsIgnoreCase(mime) ? "png" : "jpg";
        return save("covers", extension, new java.io.ByteArrayInputStream(data));
    }

    public Path resolve(String storagePath) {
        Path path = root.resolve(storagePath).normalize();
        if (!path.startsWith(root)) {
            throw new IllegalArgumentException("Path escapes the storage directory: " + storagePath);
        }
        return path;
    }

    public void delete(String storagePath) {
        try {
            Files.deleteIfExists(resolve(storagePath));
        } catch (IOException e) {
            // Nothing more can be done here; the caller is already cleaning up after a failure.
        }
    }

    private String save(String dir, String extension, InputStream in) {
        String relative = dir + "/" + UUID.randomUUID() + "." + extension;
        Path target = resolve(relative);
        try {
            Files.createDirectories(target.getParent());
            Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            delete(relative);
            throw ApiException.storageError();
        }
        return relative;
    }
}
