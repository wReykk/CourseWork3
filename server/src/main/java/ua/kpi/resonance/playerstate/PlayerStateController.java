package ua.kpi.resonance.playerstate;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import ua.kpi.resonance.common.security.CurrentUser;
import ua.kpi.resonance.playerstate.dto.PlayerStateDto;

@RestController
public class PlayerStateController {

    private final PlayerStateService states;

    public PlayerStateController(PlayerStateService states) {
        this.states = states;
    }

    /** 204 when the user has never saved a state (first login on any device). */
    @GetMapping("/api/me/player-state")
    public ResponseEntity<PlayerStateDto> get(@AuthenticationPrincipal CurrentUser me) {
        return states.get(me.id()).map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PutMapping("/api/me/player-state")
    public PlayerStateDto save(@Valid @RequestBody PlayerStateDto req, @AuthenticationPrincipal CurrentUser me) {
        return states.save(me.id(), req);
    }
}
