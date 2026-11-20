#!/usr/bin/env bash
# Generates the audio fixtures used by server tests (requires ffmpeg).
# Run from the server/ directory: bash scripts/generate-test-audio.sh
set -euo pipefail
OUT=src/test/resources/audio
mkdir -p "$OUT"
SRC=(-f lavfi -i "sine=frequency=440:duration=2" -ac 1 -ar 44100)
META=(-metadata "title=Тестовий трек" -metadata "artist=Тест Виконавець" -metadata "album=Тест Альбом"
      -metadata date=2024 -metadata track=3 -metadata genre=Rock)

ffmpeg -y -loglevel error "${SRC[@]}" "${META[@]}" -c:a libmp3lame -b:a 128k -id3v2_version 3 "$OUT/sine.mp3"
ffmpeg -y -loglevel error "${SRC[@]}" "${META[@]}" -c:a flac "$OUT/sine.flac"
ffmpeg -y -loglevel error "${SRC[@]}" "${META[@]}" -c:a pcm_s16le -write_id3v2 1 "$OUT/sine.wav"
ffmpeg -y -loglevel error "${SRC[@]}" "${META[@]}" -c:a libvorbis -q:a 3 "$OUT/sine.ogg"
ffmpeg -y -loglevel error -f lavfi -i "sine=frequency=440:duration=2" -ac 1 -ar 48000 "${META[@]}" -c:a libopus -b:a 64k "$OUT/sine.opus"
ffmpeg -y -loglevel error "${SRC[@]}" "${META[@]}" -c:a aac -b:a 128k "$OUT/sine.m4a"
ffmpeg -y -loglevel error "${SRC[@]}" -map_metadata -1 -c:a pcm_s16le -fflags +bitexact "$OUT/notags.wav"

cp "$OUT/sine.flac" "$OUT/flac_named.mp3"
head -c 64 "$OUT/sine.flac" > "$OUT/truncated.flac"
for i in $(seq 1 64); do printf 'not-an-audio-file'; done > "$OUT/garbage.mp3"
ls -l "$OUT"
