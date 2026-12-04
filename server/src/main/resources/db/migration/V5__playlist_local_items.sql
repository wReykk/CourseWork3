-- A playlist item is either a catalog track or a file on the owner's computer (only its path and tags are
-- stored; the file never reaches the server).
ALTER TABLE playlist_items ALTER COLUMN track_id DROP NOT NULL;
ALTER TABLE playlist_items
    ADD COLUMN local_path         TEXT,
    ADD COLUMN local_title        VARCHAR(300),
    ADD COLUMN local_artist       VARCHAR(300),
    ADD COLUMN local_duration_sec INT CHECK (local_duration_sec >= 0),
    ADD COLUMN local_format       audio_format;
ALTER TABLE playlist_items
    ADD CONSTRAINT playlist_items_one_source CHECK ((track_id IS NULL) <> (local_path IS NULL));
