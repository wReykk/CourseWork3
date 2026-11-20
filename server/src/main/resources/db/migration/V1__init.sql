CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TYPE user_role AS ENUM ('LISTENER', 'ADMIN');
CREATE TYPE audio_format AS ENUM ('MP3', 'FLAC', 'WAV', 'OGG', 'OPUS', 'AAC');
CREATE TYPE repeat_mode AS ENUM ('OFF', 'ALL', 'ONE');

-- Accounts ---------------------------------------------------------------

CREATE TABLE users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username      VARCHAR(50)  NOT NULL,
    email         VARCHAR(255) NOT NULL UNIQUE CHECK (email = lower(email)),
    password_hash VARCHAR(100) NOT NULL,
    role          user_role    NOT NULL DEFAULT 'LISTENER',
    blocked       BOOLEAN      NOT NULL DEFAULT false,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE refresh_tokens (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash CHAR(64)    NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked    BOOLEAN     NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id);

-- Catalog ----------------------------------------------------------------

CREATE TABLE artists (
    id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL UNIQUE,
    bio  TEXT
);

CREATE TABLE genres (
    id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE albums (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title        VARCHAR(255) NOT NULL,
    release_year SMALLINT,
    cover_path   TEXT
);

CREATE TABLE album_artists (
    album_id  UUID NOT NULL REFERENCES albums (id) ON DELETE CASCADE,
    artist_id UUID NOT NULL REFERENCES artists (id) ON DELETE CASCADE,
    PRIMARY KEY (album_id, artist_id)
);

CREATE TABLE tracks (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title        VARCHAR(255) NOT NULL,
    album_id     UUID REFERENCES albums (id) ON DELETE SET NULL,
    track_number SMALLINT,
    duration_sec INT          NOT NULL CHECK (duration_sec >= 0),
    play_count   BIGINT       NOT NULL DEFAULT 0,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX tracks_album_idx ON tracks (album_id);

CREATE TABLE track_artists (
    track_id  UUID     NOT NULL REFERENCES tracks (id) ON DELETE CASCADE,
    artist_id UUID     NOT NULL REFERENCES artists (id) ON DELETE CASCADE,
    position  SMALLINT NOT NULL DEFAULT 0,
    PRIMARY KEY (track_id, artist_id)
);
CREATE INDEX track_artists_artist_idx ON track_artists (artist_id);

CREATE TABLE track_genres (
    track_id UUID NOT NULL REFERENCES tracks (id) ON DELETE CASCADE,
    genre_id UUID NOT NULL REFERENCES genres (id) ON DELETE CASCADE,
    PRIMARY KEY (track_id, genre_id)
);

CREATE TABLE audio_files (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    track_id       UUID         NOT NULL REFERENCES tracks (id) ON DELETE CASCADE,
    format         audio_format NOT NULL,
    codec          VARCHAR(50),
    bitrate_kbps   INT,
    sample_rate_hz INT,
    channels       SMALLINT,
    size_bytes     BIGINT       NOT NULL,
    storage_path   TEXT         NOT NULL,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX audio_files_track_idx ON audio_files (track_id);

CREATE INDEX tracks_title_trgm ON tracks USING gin (title gin_trgm_ops);
CREATE INDEX artists_name_trgm ON artists USING gin (name gin_trgm_ops);
CREATE INDEX albums_title_trgm ON albums USING gin (title gin_trgm_ops);

-- Playlists --------------------------------------------------------------

CREATE TABLE playlists (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id    UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title       VARCHAR(100) NOT NULL,
    description TEXT,
    cover_path  TEXT,
    is_public   BOOLEAN      NOT NULL DEFAULT false,
    version     BIGINT       NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX playlists_owner_idx ON playlists (owner_id);

CREATE TABLE playlist_items (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    playlist_id UUID        NOT NULL REFERENCES playlists (id) ON DELETE CASCADE,
    track_id    UUID        NOT NULL REFERENCES tracks (id) ON DELETE CASCADE,
    position    INT         NOT NULL CHECK (position >= 0),
    added_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT playlist_items_position_uq UNIQUE (playlist_id, position) DEFERRABLE INITIALLY DEFERRED
);

-- Equalizer --------------------------------------------------------------

CREATE TABLE eq_presets (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id    UUID REFERENCES users (id) ON DELETE CASCADE,
    name        VARCHAR(50) NOT NULL,
    preamp_db   REAL        NOT NULL CHECK (preamp_db BETWEEN -12 AND 12),
    band_gains  REAL[]      NOT NULL CHECK (array_length(band_gains, 1) = 10
                                            AND -12 <= ALL (band_gains)
                                            AND 12 >= ALL (band_gains)),
    is_built_in BOOLEAN     NOT NULL,
    CHECK (is_built_in = (owner_id IS NULL)),
    -- NULLS NOT DISTINCT: built-in presets (owner_id IS NULL) also get unique names.
    CONSTRAINT eq_presets_owner_name_uq UNIQUE NULLS NOT DISTINCT (owner_id, name)
);

-- Library ----------------------------------------------------------------

CREATE TABLE liked_tracks (
    user_id  UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    track_id UUID        NOT NULL REFERENCES tracks (id) ON DELETE CASCADE,
    liked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, track_id)
);

CREATE TABLE listening_history (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    track_id     UUID        NOT NULL REFERENCES tracks (id) ON DELETE CASCADE,
    played_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    listened_sec INT         NOT NULL DEFAULT 0 CHECK (listened_sec >= 0)
);
CREATE INDEX listening_history_user_played_idx ON listening_history (user_id, played_at DESC);

-- Player state -----------------------------------------------------------

CREATE TABLE player_states (
    user_id      UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    current_item JSONB,
    position_sec REAL        NOT NULL DEFAULT 0,
    volume       REAL        NOT NULL DEFAULT 1 CHECK (volume BETWEEN 0 AND 1),
    shuffle      BOOLEAN     NOT NULL DEFAULT false,
    repeat_mode  repeat_mode NOT NULL DEFAULT 'OFF',
    queue        JSONB       NOT NULL DEFAULT '[]',
    eq           JSONB,
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
