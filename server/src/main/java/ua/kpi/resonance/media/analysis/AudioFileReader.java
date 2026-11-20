package ua.kpi.resonance.media.analysis;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.util.logging.Level;
import java.util.logging.Logger;
import org.jaudiotagger.audio.AudioFile;
import org.jaudiotagger.audio.AudioFileIO;
import ua.kpi.resonance.media.format.AudioFileElement;
import ua.kpi.resonance.media.format.UnsupportedAudioFormatException;

final class AudioFileReader {

    private static final Logger JAUDIOTAGGER_LOG = Logger.getLogger("org.jaudiotagger");

    static {
        JAUDIOTAGGER_LOG.setLevel(Level.OFF);
    }

    private AudioFileReader() {
    }

    static AudioFile read(AudioFileElement element) {
        try {
            return AudioFileIO.readAs(element.path().toFile(), element.format().extension());
        } catch (Exception e) {
            throw new UnsupportedAudioFormatException("Не вдалося прочитати аудіофайл: файл пошкоджено", e);
        }
    }

    static long size(AudioFileElement element) {
        try {
            return Files.size(element.path());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
