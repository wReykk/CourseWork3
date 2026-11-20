package ua.kpi.resonance.media.format;

import java.nio.file.Path;

public record Mp3File(Path path) implements AudioFileElement {

    @Override
    public AudioFormat format() {
        return AudioFormat.MP3;
    }

    @Override
    public <R> R accept(AudioFileVisitor<R> visitor) {
        return visitor.visitMp3(this);
    }
}
