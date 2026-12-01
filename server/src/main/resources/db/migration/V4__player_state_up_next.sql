-- Tracks queued with "Відтворити наступним" / "Додати в чергу" are part of the saved player state too.
ALTER TABLE player_states ADD COLUMN up_next JSONB NOT NULL DEFAULT '[]';
