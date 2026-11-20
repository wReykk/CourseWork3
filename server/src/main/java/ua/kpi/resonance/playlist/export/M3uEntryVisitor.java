package ua.kpi.resonance.playlist.export;

import ua.kpi.resonance.media.analysis.TechnicalInfoVisitor;
import ua.kpi.resonance.media.format.AacFile;
import ua.kpi.resonance.media.format.AudioFileElement;
import ua.kpi.resonance.media.format.AudioFileVisitor;
import ua.kpi.resonance.media.format.FlacFile;
import ua.kpi.resonance.media.format.Mp3File;
import ua.kpi.resonance.media.format.OggVorbisFile;
import ua.kpi.resonance.media.format.OpusFile;
import ua.kpi.resonance.media.format.WavFile;

/**
 * Формує запис одного треку для M3U-плейлиста. Тривалість береться з
 * аудіофайлу, а для форматів без втрат додається необов'язковий коментар
 * про якість, тобто результат операції залежить від формату файлу.
 */
public class M3uEntryVisitor implements AudioFileVisitor<String> {

    private final String title;
    private final String artist;
    private final String url;

    public M3uEntryVisitor(String title, String artist, String url) {
        this.title = title;
        this.artist = artist;
        this.url = url;
    }

    @Override
    public String visitMp3(Mp3File f) {
        return entry(f, false);
    }

    @Override
    public String visitFlac(FlacFile f) {
        return entry(f, true);
    }

    @Override
    public String visitWav(WavFile f) {
        return entry(f, true);
    }

    @Override
    public String visitOggVorbis(OggVorbisFile f) {
        return entry(f, false);
    }

    @Override
    public String visitOpus(OpusFile f) {
        return entry(f, false);
    }

    @Override
    public String visitAac(AacFile f) {
        return entry(f, false);
    }

    private String entry(AudioFileElement f, boolean lossless) {
        int duration = f.accept(new TechnicalInfoVisitor()).durationSec();
        StringBuilder sb = new StringBuilder();
        sb.append("#EXTINF:").append(duration).append(',').append(artist).append(" - ").append(title).append('\n');
        if (lossless) {
            sb.append("#EXTALB-QUALITY:lossless\n");
        }
        return sb.append(url).toString();
    }
}
