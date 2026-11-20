package ua.kpi.resonance.media.format;

import java.nio.file.Path;

public record OggVorbisFile(Path path) implements AudioFileElement {

    @Override
    public AudioFormat format() {
        return AudioFormat.OGG;
    }

    @Override
    public <R> R accept(AudioFileVisitor<R> visitor) {
        return visitor.visitOggVorbis(this);
    }
}
