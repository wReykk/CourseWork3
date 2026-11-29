package ua.kpi.resonance.media.analysis;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import ua.kpi.resonance.media.format.UnsupportedAudioFormatException;

/**
 * jaudiotagger не підтримує Opus, тому заголовок (OpusHead), теги (OpusTags,
 * у форматі Vorbis Comments) і тривалість читаються тут напряму з Ogg-контейнера.
 */
final class OpusReader {

    private static final int OPUS_RATE = 48000;
    private static final int MAX_PAGE_SIZE = 65307;

    record Info(int channels, int preSkip, int sampleRate, int durationSec, List<String[]> comments) {

        List<String> all(String key) {
            List<String> values = new ArrayList<>();
            for (String[] c : comments) {
                if (c[0].equalsIgnoreCase(key)) {
                    values.add(c[1]);
                }
            }
            return values;
        }

        String first(String key) {
            List<String> values = all(key);
            return values.isEmpty() || values.get(0).isBlank() ? null : values.get(0).trim();
        }
    }

    private OpusReader() {
    }

    static Info read(Path file) {
        try {
            byte[][] packets = firstPackets(file, 2);
            ByteBuffer head = ByteBuffer.wrap(packets[0]).order(ByteOrder.LITTLE_ENDIAN);
            if (packets[0].length < 19 || !text(packets[0], 0, 8).equals("OpusHead")) {
                throw new UnsupportedAudioFormatException("Некоректний заголовок Opus");
            }
            int channels = packets[0][9] & 0xFF;
            int preSkip = head.getShort(10) & 0xFFFF;
            int sampleRate = head.getInt(12);
            long granule = lastGranulePosition(file);
            int duration = (int) Math.round((granule - preSkip) / (double) OPUS_RATE);
            return new Info(channels, preSkip, sampleRate, duration, comments(packets[1]));
        } catch (IOException | RuntimeException e) {
            if (e instanceof UnsupportedAudioFormatException u) {
                throw u;
            }
            throw new UnsupportedAudioFormatException("Не вдалося прочитати аудіофайл: файл пошкоджено", e);
        }
    }

    private static List<String[]> comments(byte[] packet) {
        if (packet.length < 16 || !text(packet, 0, 8).equals("OpusTags")) {
            throw new UnsupportedAudioFormatException("Некоректні теги Opus");
        }
        ByteBuffer buf = ByteBuffer.wrap(packet).order(ByteOrder.LITTLE_ENDIAN);
        int pos = 8;
        pos += 4 + buf.getInt(pos);
        int count = buf.getInt(pos);
        pos += 4;
        List<String[]> result = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            int len = buf.getInt(pos);
            pos += 4;
            String entry = new String(packet, pos, len, StandardCharsets.UTF_8);
            pos += len;
            int eq = entry.indexOf('=');
            if (eq > 0) {
                result.add(new String[] {entry.substring(0, eq), entry.substring(eq + 1)});
            }
        }
        return result;
    }

    private static byte[][] firstPackets(Path file, int wanted) throws IOException {
        byte[][] packets = new byte[wanted][];
        int done = 0;
        ByteArrayOutputStream current = new ByteArrayOutputStream();
        try (InputStream in = Files.newInputStream(file)) {
            while (done < wanted) {
                byte[] header = in.readNBytes(27);
                if (header.length < 27 || !text(header, 0, 4).equals("OggS")) {
                    throw new UnsupportedAudioFormatException("Пошкоджений Ogg-контейнер");
                }
                int segments = header[26] & 0xFF;
                byte[] lacing = in.readNBytes(segments);
                for (int i = 0; i < segments && done < wanted; i++) {
                    int size = lacing[i] & 0xFF;
                    current.write(in.readNBytes(size));
                    if (size < 255) {
                        packets[done++] = current.toByteArray();
                        current.reset();
                    }
                }
            }
        }
        return packets;
    }

    private static long lastGranulePosition(Path file) throws IOException {
        try (RandomAccessFile raf = new RandomAccessFile(file.toFile(), "r")) {
            long length = raf.length();
            int size = (int) Math.min(length, MAX_PAGE_SIZE);
            byte[] tail = new byte[size];
            raf.seek(length - size);
            raf.readFully(tail);
            for (int i = size - 27; i >= 0; i--) {
                if (tail[i] == 'O' && tail[i + 1] == 'g' && tail[i + 2] == 'g' && tail[i + 3] == 'S') {
                    return ByteBuffer.wrap(tail).order(ByteOrder.LITTLE_ENDIAN).getLong(i + 6);
                }
            }
        }
        throw new UnsupportedAudioFormatException("Пошкоджений Ogg-контейнер");
    }

    private static String text(byte[] data, int offset, int length) {
        return new String(data, offset, length, StandardCharsets.ISO_8859_1);
    }
}
