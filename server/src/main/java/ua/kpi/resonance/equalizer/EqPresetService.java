package ua.kpi.resonance.equalizer;

import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.equalizer.dto.EqPresetDto;
import ua.kpi.resonance.equalizer.dto.EqPresetRequest;

@Service
@Transactional
public class EqPresetService {

    private final EqPresetRepository presets;

    public EqPresetService(EqPresetRepository presets) {
        this.presets = presets;
    }

    @Transactional(readOnly = true)
    public List<EqPresetDto> list(UUID userId) {
        return presets.findVisibleTo(userId).stream().map(EqPresetService::toDto).toList();
    }

    public EqPresetDto create(UUID userId, EqPresetRequest req) {
        EqBands.check(req.preampDb(), req.bandGains());
        String name = req.name().strip();
        if (presets.existsByOwnerIdAndName(userId, name)) {
            throw nameTaken();
        }
        return toDto(save(new EqPreset(userId, name, req.preampDb(), req.bandGains())));
    }

    public EqPresetDto update(UUID userId, UUID presetId, EqPresetRequest req) {
        EqPreset preset = requireEditable(userId, presetId);
        EqBands.check(req.preampDb(), req.bandGains());
        String name = req.name().strip();
        if (presets.existsByOwnerIdAndNameAndIdNot(userId, name, presetId)) {
            throw nameTaken();
        }
        preset.update(name, req.preampDb(), req.bandGains());
        return toDto(save(preset));
    }

    public void delete(UUID userId, UUID presetId) {
        presets.delete(requireEditable(userId, presetId));
    }

    /** Built-in: 403. Another user's or missing: 404 (we do not reveal that it exists). */
    private EqPreset requireEditable(UUID userId, UUID presetId) {
        EqPreset preset = presets.findById(presetId).orElseThrow(() -> ApiException.notFound("Пресет"));
        if (preset.isBuiltIn()) {
            throw ApiException.forbidden();
        }
        if (!userId.equals(preset.getOwnerId())) {
            throw ApiException.notFound("Пресет");
        }
        return preset;
    }

    /** The UNIQUE (owner_id, name) constraint still catches a race between two simultaneous requests. */
    private EqPreset save(EqPreset preset) {
        try {
            return presets.saveAndFlush(preset);
        } catch (DataIntegrityViolationException e) {
            throw nameTaken();
        }
    }

    private static ApiException nameTaken() {
        return ApiException.conflict("PRESET_NAME_TAKEN", "Пресет з такою назвою вже існує");
    }

    private static EqPresetDto toDto(EqPreset p) {
        return new EqPresetDto(p.getId(), p.getName(), p.getPreampDb(), p.getBandGains(), p.isBuiltIn());
    }
}
