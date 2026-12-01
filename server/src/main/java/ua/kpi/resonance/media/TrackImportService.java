package ua.kpi.resonance.media;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import ua.kpi.resonance.catalog.Album;
import ua.kpi.resonance.catalog.AlbumRepository;
import ua.kpi.resonance.catalog.Artist;
import ua.kpi.resonance.catalog.CatalogLookups;
import ua.kpi.resonance.catalog.CatalogService;
import ua.kpi.resonance.catalog.Track;
import ua.kpi.resonance.catalog.TrackRepository;
import ua.kpi.resonance.catalog.dto.TrackDto;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.media.analysis.MetadataExtractionVisitor;
import ua.kpi.resonance.media.analysis.TechnicalInfo;
import ua.kpi.resonance.media.analysis.TechnicalInfoVisitor;
import ua.kpi.resonance.media.analysis.TrackTags;
import ua.kpi.resonance.media.format.AudioFileElement;
import ua.kpi.resonance.media.format.AudioFormatDetector;
import ua.kpi.resonance.media.format.UnsupportedAudioFormatException;

/**
 * Adds an uploaded audio file to the catalog: the bytes go to a temporary file, the format is detected by
 * content, tags and technical data are read with visitors, then artist/album/genre are found or created.
 *
 * <p>Each file is imported in its own transaction (via {@link TransactionTemplate}, so there is no proxy
 * self-call problem). Files on disk are not covered by database transactions, so every file written inside
 * the transaction is deleted again if the transaction does not commit.
 */
@Service
public class TrackImportService {

    private static final Logger log = LoggerFactory.getLogger(TrackImportService.class);

    private final MediaStorage storage;
    private final TrackRepository tracks;
    private final AlbumRepository albums;
    private final CatalogLookups lookups;
    private final AudioFileRepository audioFiles;
    private final CatalogService catalog;
    private final TransactionTemplate tx;

    public TrackImportService(MediaStorage storage, TrackRepository tracks, CatalogLookups lookups,
            AlbumRepository albums, AudioFileRepository audioFiles,
            CatalogService catalog, PlatformTransactionManager transactionManager) {
        this.storage = storage;
        this.tracks = tracks;
        this.albums = albums;
        this.lookups = lookups;
        this.audioFiles = audioFiles;
        this.catalog = catalog;
        this.tx = new TransactionTemplate(transactionManager);
    }

    public TrackDto importFile(InputStream in, String originalFileName) {
        return importFile(in, originalFileName, false);
    }

    /**
     * {@code skipDuplicates}: a file of the same format and size whose track has the same title is taken to be
     * already in the catalog (re-running a folder import must not double it). Uploads by an admin are not checked.
     */
    private TrackDto importFile(InputStream in, String originalFileName, boolean skipDuplicates) {
        Path temp = writeTemp(in);
        try {
            AudioFileElement element = AudioFormatDetector.detect(temp);
            TechnicalInfo info = element.accept(new TechnicalInfoVisitor());
            TrackTags tags = element.accept(new MetadataExtractionVisitor(originalFileName));
            if (skipDuplicates && audioFiles.existsByFormatAndSizeBytesAndTrack_TitleIgnoreCase(
                    element.format(), sizeOf(temp), tags.title())) {
                throw ApiException.conflict("DUPLICATE_TRACK", "Такий трек уже є в каталозі");
            }
            return tx.execute(status -> persist(element, temp, info, tags));
        } catch (UnsupportedAudioFormatException e) {
            throw ApiException.unsupportedFormat();
        } finally {
            deleteQuietly(temp);
        }
    }

    public ImportResult importFolder(Path dir) {
        List<Path> files;
        try (Stream<Path> walk = Files.walk(dir)) {
            files = walk.filter(Files::isRegularFile).sorted().toList();
        } catch (IOException e) {
            throw ApiException.storageError();
        }
        List<TrackDto> imported = new ArrayList<>();
        List<String> skipped = new ArrayList<>();
        for (Path file : files) {
            String name = file.getFileName().toString();
            try (InputStream in = Files.newInputStream(file)) {
                imported.add(importFile(in, name, true));
            } catch (ApiException | IOException e) {
                log.warn("Skipped {}: {}", file, e.getMessage());
                skipped.add(name);
            }
        }
        return new ImportResult(imported, skipped);
    }

    private TrackDto persist(AudioFileElement element, Path temp, TechnicalInfo info, TrackTags tags) {
        List<String> savedFiles = new ArrayList<>();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status == STATUS_ROLLED_BACK) {
                    savedFiles.forEach(storage::delete);
                }
            }
        });

        String audioPath;
        try (InputStream audio = Files.newInputStream(temp)) {
            audioPath = storage.saveAudio(audio, element.format());
        } catch (IOException e) {
            throw ApiException.storageError();
        }
        savedFiles.add(audioPath);

        List<Artist> trackArtists = new ArrayList<>();
        for (String name : tags.artists()) {
            Artist artist = lookups.artist(name);
            if (!trackArtists.contains(artist)) {
                trackArtists.add(artist);
            }
        }
        Album album = tags.album() == null ? null : findOrCreateAlbum(tags, trackArtists.get(0));
        if (album != null && album.getCoverPath() == null && tags.coverImage() != null) {
            String coverPath = storage.saveCover(tags.coverImage(), tags.coverMime());
            savedFiles.add(coverPath);
            album.setCoverPath(coverPath);
        }

        Track track = new Track(tags.title(), album, tags.trackNumber(), info.durationSec());
        track.getArtists().addAll(trackArtists);
        if (tags.genre() != null) {
            track.getGenres().add(lookups.genre(tags.genre()));
        }
        tracks.save(track);
        AudioFileEntity file = new AudioFileEntity(track, element.format(), info.codec(), info.bitrateKbps(),
                info.sampleRateHz(), sizeOf(temp), audioPath);
        audioFiles.save(file);
        track.getFiles().add(file);
        return catalog.describe(track);
    }

    private Album findOrCreateAlbum(TrackTags tags, Artist mainArtist) {
        return albums.findFirstByTitleIgnoreCaseAndArtists_NameIgnoreCase(tags.album(), mainArtist.getName())
                .orElseGet(() -> {
                    Album created = new Album(tags.album(), tags.year(), null);
                    created.getArtists().add(mainArtist);
                    return albums.save(created);
                });
    }

    private static Path writeTemp(InputStream in) {
        Path temp = null;
        try {
            temp = Files.createTempFile("resonance-upload-", ".tmp");
            Files.copy(in, temp, StandardCopyOption.REPLACE_EXISTING);
            return temp;
        } catch (IOException e) {
            deleteQuietly(temp);
            throw ApiException.storageError();
        }
    }

    private static long sizeOf(Path file) {
        try {
            return Files.size(file);
        } catch (IOException e) {
            throw ApiException.storageError();
        }
    }

    private static void deleteQuietly(Path file) {
        if (file == null) {
            return;
        }
        try {
            Files.deleteIfExists(file);
        } catch (IOException e) {
            log.warn("Could not delete temp file {}", file);
        }
    }
}
