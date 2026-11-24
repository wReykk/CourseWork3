package ua.kpi.resonance.playlist.m3uimport;

import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/** Reads plain and extended M3U: one location per line, optionally preceded by {@code #EXTINF:<sec>,<label>}. */
public final class M3uParser {

    /** {@code label} is the text after the comma in {@code #EXTINF}, or null when the entry had none. */
    public record Entry(String location, String label) {
    }

    private static final Charset WINDOWS_1251 = Charset.forName("windows-1251");

    private M3uParser() {
    }

    public static List<Entry> parse(byte[] content) {
        List<Entry> entries = new ArrayList<>();
        String label = null;
        for (String raw : decode(content).split("\\R")) {
            String line = raw.strip();
            if (line.isEmpty()) {
                continue;
            }
            if (line.startsWith("#")) {
                if (line.regionMatches(true, 0, "#EXTINF:", 0, 8)) {
                    int comma = line.indexOf(',');
                    label = comma < 0 ? null : blankToNull(line.substring(comma + 1).strip());
                }
                continue;
            }
            entries.add(new Entry(line, label));
            label = null;
        }
        return entries;
    }

    /** {@code .m3u8} is UTF-8; old Windows players wrote {@code .m3u} in the local code page, here Cyrillic. */
    private static String decode(byte[] content) {
        String text;
        try {
            text = StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(content)).toString();
        } catch (CharacterCodingException e) {
            text = new String(content, WINDOWS_1251);
        }
        return text.startsWith("﻿") ? text.substring(1) : text;
    }

    private static String blankToNull(String s) {
        return s.isEmpty() ? null : s;
    }
}
