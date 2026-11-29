package ua.kpi.resonance.media.analysis;

import org.jaudiotagger.audio.AudioHeader;
import ua.kpi.resonance.media.format.AacFile;
import ua.kpi.resonance.media.format.AudioFileElement;
import ua.kpi.resonance.media.format.AudioFileVisitor;
import ua.kpi.resonance.media.format.FlacFile;
import ua.kpi.resonance.media.format.Mp3File;
import ua.kpi.resonance.media.format.OggVorbisFile;
import ua.kpi.resonance.media.format.OpusFile;
import ua.kpi.resonance.media.format.WavFile;

/**
 * Читає технічні характеристики аудіофайлу: кодек, бітрейт, частоту
 * дискретизації, кількість каналів і тривалість. Назва кодека залежить від
 * формату, тому вона задається у відповідному методі відвідувача.
 */
public class TechnicalInfoVisitor implements AudioFileVisitor<TechnicalInfo> {

    @Override
    public TechnicalInfo visitMp3(Mp3File f) {
        return read(f, "MP3");
    }

    @Override
    public TechnicalInfo visitFlac(FlacFile f) {
        return read(f, "FLAC");
    }

    @Override
    public TechnicalInfo visitWav(WavFile f) {
        return read(f, "PCM");
    }

    @Override
    public TechnicalInfo visitOggVorbis(OggVorbisFile f) {
        return read(f, "Vorbis");
    }

    @Override
    public TechnicalInfo visitOpus(OpusFile f) {
        OpusReader.Info info = OpusReader.read(f.path());
        return new TechnicalInfo("Opus", null, info.sampleRate(), info.channels(), info.durationSec());
    }

    @Override
    public TechnicalInfo visitAac(AacFile f) {
        return read(f, "AAC");
    }

    private TechnicalInfo read(AudioFileElement f, String codec) {
        AudioHeader h = AudioFileReader.read(f).getAudioHeader();
        long bitrate = h.getBitRateAsNumber();
        return new TechnicalInfo(
                codec,
                bitrate > 0 ? (int) bitrate : null,
                h.getSampleRateAsNumber() > 0 ? h.getSampleRateAsNumber() : null,
                channels(h.getChannels()),
                (int) Math.round(h.getPreciseTrackLength()));
    }

    private static Integer channels(String value) {
        if (value == null) {
            return null;
        }
        try {
            return Integer.parseInt(value.trim());
        } catch (NumberFormatException e) {
            return value.toLowerCase().contains("mono") ? 1 : 2;
        }
    }
}
