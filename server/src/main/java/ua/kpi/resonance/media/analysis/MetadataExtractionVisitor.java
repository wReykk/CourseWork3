package ua.kpi.resonance.media.analysis;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jaudiotagger.audio.AudioFile;
import org.jaudiotagger.tag.FieldKey;
import org.jaudiotagger.tag.Tag;
import org.jaudiotagger.tag.images.Artwork;
import ua.kpi.resonance.media.format.AacFile;
import ua.kpi.resonance.media.format.AudioFileElement;
import ua.kpi.resonance.media.format.AudioFileVisitor;
import ua.kpi.resonance.media.format.FlacFile;
import ua.kpi.resonance.media.format.Mp3File;
import ua.kpi.resonance.media.format.OggVorbisFile;
import ua.kpi.resonance.media.format.OpusFile;
import ua.kpi.resonance.media.format.WavFile;

/**
 * Витягує з аудіофайлу метадані (назва, виконавці, альбом, рік, номер,
 * жанр, обкладинка). Кожен формат зберігає теги по-своєму: ID3v2 у MP3,
 * Vorbis Comments у FLAC/Ogg/Opus, атоми MP4 в AAC, INFO-чанк у WAV. Кожен
 * метод відвідувача читає теги свого формату й повертає однаковий результат.
 */
public class MetadataExtractionVisitor implements AudioFileVisitor<TrackTags> {

    static final String UNKNOWN_ARTIST = "Невідомий виконавець";
    private static final Pattern ARTIST_SEPARATOR =
            Pattern.compile("\\s*(?:;|/|\\bfeat\\.)\\s*", Pattern.CASE_INSENSITIVE);
    private static final Pattern DIGITS = Pattern.compile("\\d+");

    private final String fallbackFileName;

    public MetadataExtractionVisitor(String fallbackFileName) {
        this.fallbackFileName = fallbackFileName;
    }

    @Override
    public TrackTags visitMp3(Mp3File f) {
        return extract(f);
    }

    @Override
    public TrackTags visitFlac(FlacFile f) {
        return extract(f);
    }

    @Override
    public TrackTags visitWav(WavFile f) {
        return extract(f);
    }

    @Override
    public TrackTags visitOggVorbis(OggVorbisFile f) {
        return extract(f);
    }

    @Override
    public TrackTags visitOpus(OpusFile f) {
        OpusReader.Info info = OpusReader.read(f.path());
        return build(
                info.first("TITLE"),
                info.all("ARTIST"),
                info.first("ALBUM"),
                info.first("DATE"),
                info.first("TRACKNUMBER"),
                info.first("GENRE"),
                null,
                null);
    }

    @Override
    public TrackTags visitAac(AacFile f) {
        return extract(f);
    }

    static List<String> splitArtists(String raw) {
        List<String> result = new ArrayList<>();
        if (raw != null) {
            for (String part : ARTIST_SEPARATOR.split(raw)) {
                if (!part.isBlank()) {
                    result.add(part.trim());
                }
            }
        }
        return result.isEmpty() ? List.of(UNKNOWN_ARTIST) : result;
    }

    private TrackTags extract(AudioFileElement element) {
        AudioFile file = AudioFileReader.read(element);
        Tag tag = file.getTag();
        if (tag == null) {
            return build(null, List.of(), null, null, null, null, null, null);
        }
        Artwork cover = tag.getFirstArtwork();
        return build(
                first(tag, FieldKey.TITLE),
                tag.getAll(FieldKey.ARTIST),
                first(tag, FieldKey.ALBUM),
                first(tag, FieldKey.YEAR),
                first(tag, FieldKey.TRACK),
                first(tag, FieldKey.GENRE),
                cover == null ? null : cover.getBinaryData(),
                cover == null ? null : cover.getMimeType());
    }

    private TrackTags build(String title, List<String> artistValues, String album, String year, String track,
            String genre, byte[] cover, String coverMime) {
        return new TrackTags(
                titleOrFallback(title), artists(artistValues), album, number(year), number(track), genre, cover,
                coverMime);
    }

    private static List<String> artists(List<String> values) {
        List<String> result = new ArrayList<>();
        for (String value : values) {
            result.addAll(splitArtists(value));
        }
        result.remove(UNKNOWN_ARTIST);
        return result.isEmpty() ? List.of(UNKNOWN_ARTIST) : result;
    }

    private String titleOrFallback(String title) {
        if (title != null && !title.isBlank()) {
            return title.trim();
        }
        int dot = fallbackFileName.lastIndexOf('.');
        return dot > 0 ? fallbackFileName.substring(0, dot) : fallbackFileName;
    }

    private static String first(Tag tag, FieldKey key) {
        String value = tag.getFirst(key);
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static Integer number(String value) {
        if (value == null) {
            return null;
        }
        Matcher m = DIGITS.matcher(value);
        return m.find() ? Integer.valueOf(m.group()) : null;
    }
}
