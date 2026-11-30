package ua.kpi.resonance.equalizer;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** A 10-band equalizer preset; built-in ones have no owner and are read-only. */
@Entity
@Table(name = "eq_presets")
public class EqPreset {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "owner_id", updatable = false)
    private UUID ownerId;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(name = "preamp_db", nullable = false)
    private float preampDb;

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "band_gains", nullable = false, columnDefinition = "real[]")
    private float[] bandGains;

    @Column(name = "is_built_in", nullable = false, updatable = false)
    private boolean builtIn;

    protected EqPreset() {
        // for JPA
    }

    public EqPreset(UUID ownerId, String name, float preampDb, float[] bandGains) {
        this.ownerId = ownerId;
        this.builtIn = false;
        update(name, preampDb, bandGains);
    }

    public void update(String name, float preampDb, float[] bandGains) {
        this.name = name;
        this.preampDb = preampDb;
        this.bandGains = bandGains.clone();
    }

    public UUID getId() {
        return id;
    }

    public UUID getOwnerId() {
        return ownerId;
    }

    public String getName() {
        return name;
    }

    public float getPreampDb() {
        return preampDb;
    }

    public float[] getBandGains() {
        return bandGains.clone();
    }

    public boolean isBuiltIn() {
        return builtIn;
    }
}
