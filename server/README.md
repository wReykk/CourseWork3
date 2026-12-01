# Resonance server

REST API and audio streaming for the Resonance music player: accounts (JWT), catalog and search, playlists,
likes and listening history, equalizer presets, player state sync and an admin area.

Stack: Java 21, Spring Boot 4, PostgreSQL (with `pg_trgm`), Flyway, Maven Wrapper.

## Requirements

- JDK 21 (`JAVA_HOME` pointing to it).
- PostgreSQL 15 or newer, UTF-8 databases.
- Optional: `ffmpeg`, only to regenerate the test audio fixtures (`bash scripts/generate-test-audio.sh`).

## First-time setup

1. Create the database role and the `resonance` / `resonance_test` databases (as the `postgres` superuser):

   ```sh
   psql -U postgres -v pw="<DB password>" -f scripts/create-db.sql
   ```

2. Copy `.env.local.example` to `.env.local` and fill it in. The file is git-ignored and is read on startup.

   | Variable | Required | Default | Meaning |
   |---|---|---|---|
   | `DB_PASSWORD` | yes | — | password of the `resonance` DB role |
   | `JWT_SECRET` | yes | — | HMAC key for access tokens, at least 32 characters |
   | `ADMIN_PASSWORD` | yes | — | password of the administrator created on first start |
   | `ADMIN_EMAIL` | no | `admin@resonance.local` | administrator login |
   | `DB_URL` | no | `jdbc:postgresql://localhost:5432/resonance` | JDBC URL |
   | `DB_USER` | no | `resonance` | DB role |
   | `STORAGE_DIR` | no | `./storage` | where uploaded audio files and covers are kept |
   | `PORT` | no | `8080` | HTTP port |

   Real environment variables override `.env.local`.

## Run

```sh
./mvnw spring-boot:run
```

Flyway creates the schema on first start; the administrator account is created if it does not exist yet.

Fill the catalog from a folder of music files (every supported file in the folder is imported at startup;
the format is detected from the file contents, other files are skipped and logged):

```sh
./mvnw spring-boot:run -Dspring-boot.run.arguments="--resonance.import-dir=C:/Music/demo"
```

Running the import again with the same folder is safe: a file whose format and size match an existing file of a
track with the same title is skipped as a duplicate (it is listed among the skipped files in the log). Files
uploaded by an admin through the API are not checked; an admin removes a duplicate with
`DELETE /api/admin/tracks/{id}`.

Supported formats: MP3, FLAC, WAV, Ogg Vorbis, Opus, AAC/M4A. Tags (title, artists, album, year, track number,
genre, cover) are read from the files; untagged files get their title from the file name.

Quick check:

```sh
curl -s -X POST http://localhost:8080/api/auth/login -H "Content-Type: application/json" \
     -d '{"email":"admin@resonance.local","password":"<ADMIN_PASSWORD>"}'
curl -s http://localhost:8080/api/tracks -H "Authorization: Bearer <accessToken>"
```

## Tests

```sh
./mvnw test
```

Tests use the `resonance_test` database (override with `TEST_DB_URL`);
uploaded files go to `target/test-storage`.

## Layout

Packages under `ua.kpi.resonance` follow functional modules: `auth`, `user`, `catalog`, `media` (format detection
and tag reading, Visitor pattern), `streaming`, `playlist`, `library`, `equalizer`, `playerstate`, `admin`,
`common` (errors, security, configuration). Each module has its controller, service, repositories and DTOs.
