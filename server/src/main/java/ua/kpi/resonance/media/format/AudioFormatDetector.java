package ua.kpi.resonance.media.format;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

public final class AudioFormatDetector {

    private static final int HEADER_SIZE = 64;
    private static final int MIN_SIZE = 12;

    private AudioFormatDetector() {
    }

    public static AudioFileElement detect(Path file) {
        byte[] h = readHeader(file);
        if (h.length < MIN_SIZE) {
            throw unsupported();
        }
        if (startsWith(h, "ID3")) {
            return new Mp3File(file);
        }
        if (startsWith(h, "fLaC")) {
            return new FlacFile(file);
        }
        if (startsWith(h, "RIFF") && ascii(h, 8, 4).equals("WAVE")) {
            return new WavFile(file);
        }
        if (startsWith(h, "OggS")) {
            return detectOgg(file, h);
        }
        if (ascii(h, 4, 4).equals("ftyp")) {
            return new AacFile(file);
        }
        if (isAdts(h)) {
            return new AacFile(file);
        }
        if (isMp3Frame(h)) {
            return new Mp3File(file);
        }
        throw unsupported();
    }

    private static AudioFileElement detectOgg(Path file, byte[] h) {
        String text = new String(h, StandardCharsets.ISO_8859_1);
        if (text.contains("\u0001vorbis")) {
            return new OggVorbisFile(file);
        }
        if (text.contains("OpusHead")) {
            return new OpusFile(file);
        }
        throw unsupported();
    }

    private static boolean isAdts(byte[] h) {
        return (h[0] & 0xFF) == 0xFF && ((h[1] & 0xFF) == 0xF1 || (h[1] & 0xFF) == 0xF9);
    }

    private static boolean isMp3Frame(byte[] h) {
        int b1 = h[1] & 0xFF;
        int layer = (b1 >> 1) & 0x03;
        return (h[0] & 0xFF) == 0xFF && (b1 & 0xE0) == 0xE0 && layer != 0;
    }

    private static boolean startsWith(byte[] h, String prefix) {
        return ascii(h, 0, prefix.length()).equals(prefix);
    }

    private static String ascii(byte[] h, int offset, int length) {
        return new String(h, offset, length, StandardCharsets.ISO_8859_1);
    }

    private static byte[] readHeader(Path file) {
        try (InputStream in = Files.newInputStream(file)) {
            return in.readNBytes(HEADER_SIZE);
        } catch (IOException e) {
            throw new UnsupportedAudioFormatException("Не вдалося прочитати файл", e);
        }
    }

    private static UnsupportedAudioFormatException unsupported() {
        return new UnsupportedAudioFormatException("Непідтримуваний формат аудіофайлу");
    }
}
