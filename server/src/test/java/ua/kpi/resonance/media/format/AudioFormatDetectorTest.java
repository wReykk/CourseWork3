package ua.kpi.resonance.media.format;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class AudioFormatDetectorTest {

    static Path fixture(String name) {
        return Paths.get("src/test/resources/audio", name);
    }

    @Test
    void detectsEachFixture() {
        assertThat(AudioFormatDetector.detect(fixture("sine.mp3"))).isInstanceOf(Mp3File.class);
        assertThat(AudioFormatDetector.detect(fixture("sine.flac"))).isInstanceOf(FlacFile.class);
        assertThat(AudioFormatDetector.detect(fixture("sine.wav"))).isInstanceOf(WavFile.class);
        assertThat(AudioFormatDetector.detect(fixture("sine.ogg"))).isInstanceOf(OggVorbisFile.class);
        assertThat(AudioFormatDetector.detect(fixture("sine.opus"))).isInstanceOf(OpusFile.class);
        assertThat(AudioFormatDetector.detect(fixture("sine.m4a"))).isInstanceOf(AacFile.class);
    }

    @Test
    void detectsByContentNotExtension() {
        AudioFileElement element = AudioFormatDetector.detect(fixture("flac_named.mp3"));
        assertThat(element).isInstanceOf(FlacFile.class);
        assertThat(element.format()).isEqualTo(AudioFormat.FLAC);
    }

    @Test
    void rejectsGarbageAndTiny(@TempDir Path dir) throws Exception {
        assertThatThrownBy(() -> AudioFormatDetector.detect(fixture("garbage.mp3")))
                .isInstanceOf(UnsupportedAudioFormatException.class);
        Path tiny = Files.write(dir.resolve("tiny.mp3"), new byte[] {1, 2, 3, 4, 5});
        assertThatThrownBy(() -> AudioFormatDetector.detect(tiny))
                .isInstanceOf(UnsupportedAudioFormatException.class);
    }

    @Test
    void detectsAdtsAsAacBeforeMp3Sync(@TempDir Path dir) throws Exception {
        byte[] adts = new byte[64];
        adts[0] = (byte) 0xFF;
        adts[1] = (byte) 0xF1;
        Path file = Files.write(dir.resolve("a.bin"), adts);
        assertThat(AudioFormatDetector.detect(file)).isInstanceOf(AacFile.class);
    }

    @Test
    void exposesMimeAndExtension() {
        assertThat(AudioFormat.MP3.mimeType()).isEqualTo("audio/mpeg");
        assertThat(AudioFormat.AAC.mimeType()).isEqualTo("audio/mp4");
        assertThat(AudioFormat.AAC.extension()).isEqualTo("m4a");
        assertThat(AudioFormat.OPUS.extension()).isEqualTo("opus");
    }
}
