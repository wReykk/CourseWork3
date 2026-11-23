package ua.kpi.resonance.equalizer;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import ua.kpi.resonance.common.security.CurrentUser;
import ua.kpi.resonance.equalizer.dto.EqPresetDto;
import ua.kpi.resonance.equalizer.dto.EqPresetRequest;

@RestController
public class EqPresetController {

    private final EqPresetService presets;

    public EqPresetController(EqPresetService presets) {
        this.presets = presets;
    }

    @GetMapping("/api/eq-presets")
    public List<EqPresetDto> list(@AuthenticationPrincipal CurrentUser me) {
        return presets.list(me.id());
    }

    @PostMapping("/api/eq-presets")
    @ResponseStatus(HttpStatus.CREATED)
    public EqPresetDto create(@Valid @RequestBody EqPresetRequest req, @AuthenticationPrincipal CurrentUser me) {
        return presets.create(me.id(), req);
    }

    @PutMapping("/api/eq-presets/{id}")
    public EqPresetDto update(@PathVariable UUID id, @Valid @RequestBody EqPresetRequest req,
            @AuthenticationPrincipal CurrentUser me) {
        return presets.update(me.id(), id, req);
    }

    @DeleteMapping("/api/eq-presets/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser me) {
        presets.delete(me.id(), id);
    }
}
