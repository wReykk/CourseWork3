INSERT INTO genres (name) VALUES
    ('Rock'), ('Pop'), ('Jazz'), ('Classical'), ('Hip-Hop'),
    ('Electronic'), ('Metal'), ('Folk'), ('Blues'), ('Other');

INSERT INTO eq_presets (owner_id, name, preamp_db, band_gains, is_built_in) VALUES
    (NULL, 'Flat',        0, '{0,0,0,0,0,0,0,0,0,0}',      true),
    (NULL, 'Rock',       -2, '{5,4,3,1,-1,-1,1,3,4,5}',    true),
    (NULL, 'Pop',        -1, '{-1,1,3,4,4,2,0,-1,-1,-1}',  true),
    (NULL, 'Jazz',       -1, '{3,2,1,2,-1,-1,0,1,2,3}',    true),
    (NULL, 'Classical',   0, '{4,3,2,1,-1,-1,0,2,3,4}',    true),
    (NULL, 'Bass Boost', -4, '{8,7,5,3,1,0,0,0,0,0}',      true),
    (NULL, 'Vocal',      -1, '{-2,-1,0,2,4,4,3,1,0,-1}',   true),
    (NULL, 'Electronic', -2, '{5,4,1,0,-2,1,0,1,4,5}',     true);
