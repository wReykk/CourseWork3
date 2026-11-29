package ua.kpi.resonance.media.analysis;

import java.util.EnumMap;
import java.util.Map;
import ua.kpi.resonance.media.format.AacFile;
import ua.kpi.resonance.media.format.AudioFileElement;
import ua.kpi.resonance.media.format.AudioFileVisitor;
import ua.kpi.resonance.media.format.AudioFormat;
import ua.kpi.resonance.media.format.FlacFile;
import ua.kpi.resonance.media.format.Mp3File;
import ua.kpi.resonance.media.format.OggVorbisFile;
import ua.kpi.resonance.media.format.OpusFile;
import ua.kpi.resonance.media.format.WavFile;

/**
 * Збирає статистику бібліотеки за форматами: кількість файлів і сумарний
 * розмір для кожного формату, а також співвідношення форматів без втрат
 * (FLAC, WAV) і з втратами. Відвідувач накопичує стан, тому його достатньо
 * один раз пропустити через усі файли, а потім викликати {@link #result()}.
 */
public class FormatStatisticsVisitor implements AudioFileVisitor<Void> {

    private final Map<AudioFormat, long[]> totals = new EnumMap<>(AudioFormat.class);
    private long lossless;
    private long lossy;

    public FormatStatisticsVisitor() {
        for (AudioFormat format : AudioFormat.values()) {
            totals.put(format, new long[2]);
        }
    }

    @Override
    public Void visitMp3(Mp3File f) {
        return record(f, false);
    }

    @Override
    public Void visitFlac(FlacFile f) {
        return record(f, true);
    }

    @Override
    public Void visitWav(WavFile f) {
        return record(f, true);
    }

    @Override
    public Void visitOggVorbis(OggVorbisFile f) {
        return record(f, false);
    }

    @Override
    public Void visitOpus(OpusFile f) {
        return record(f, false);
    }

    @Override
    public Void visitAac(AacFile f) {
        return record(f, false);
    }

    public FormatStatistics result() {
        Map<AudioFormat, FormatStatistics.Entry> byFormat = new EnumMap<>(AudioFormat.class);
        totals.forEach((format, t) -> byFormat.put(format, new FormatStatistics.Entry(t[0], t[1])));
        return new FormatStatistics(byFormat, lossless, lossy);
    }

    private Void record(AudioFileElement f, boolean isLossless) {
        long[] t = totals.get(f.format());
        t[0]++;
        t[1] += AudioFileReader.size(f);
        if (isLossless) {
            lossless++;
        } else {
            lossy++;
        }
        return null;
    }
}
