-- Hibernate maps the @OrderColumn list index (track_artists.position) to INTEGER.
ALTER TABLE track_artists ALTER COLUMN position TYPE INT;
