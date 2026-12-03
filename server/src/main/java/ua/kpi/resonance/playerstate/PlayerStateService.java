package ua.kpi.resonance.playerstate;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.equalizer.EqBands;
import ua.kpi.resonance.playerstate.dto.PlayerStateDto;
import ua.kpi.resonance.playerstate.dto.QueueItemDto;

@Service
@Transactional
public class PlayerStateService {

    private final PlayerStateRepository states;

    public PlayerStateService(PlayerStateRepository states) {
        this.states = states;
    }

    @Transactional(readOnly = true)
    public Optional<PlayerStateDto> get(UUID userId) {
        return states.findById(userId).map(PlayerStateService::toDto);
    }

    /** Upsert: the first save creates the row, later saves overwrite it completely. */
    public PlayerStateDto save(UUID userId, PlayerStateDto req) {
        List<QueueItemDto> queue = req.queue() == null ? List.of() : req.queue();
        List<QueueItemDto> upNext = req.upNext() == null ? List.of() : req.upNext();
        if (req.currentItem() != null) {
            checkItem(req.currentItem());
        }
        queue.forEach(PlayerStateService::checkItem);
        upNext.forEach(PlayerStateService::checkItem);
        if (req.eq() != null) {
            EqBands.check(req.eq().preampDb(), req.eq().bandGains());
        }

        states.insertIfAbsent(userId);
        PlayerState state = states.findById(userId).orElseThrow();
        state.replace(req.currentItem(), req.positionSec(), req.volume(), req.shuffle(), req.repeatMode(),
                queue, upNext, req.eq());
        return toDto(states.saveAndFlush(state));
    }

    /** A catalog item must point to a track; a local item must carry its path. */
    private static void checkItem(QueueItemDto item) {
        boolean ok = QueueItemDto.CATALOG.equals(item.kind())
                ? item.trackId() != null
                : item.localPath() != null && !item.localPath().isBlank();
        if (!ok) {
            throw ApiException.badRequest("Елемент черги CATALOG потребує trackId, LOCAL — localPath");
        }
    }

    private static PlayerStateDto toDto(PlayerState s) {
        return new PlayerStateDto(s.getCurrentItem(), s.getPositionSec(), s.getVolume(), s.isShuffle(),
                s.getRepeatMode(), s.getQueue(), s.getUpNext(), s.getEq(), s.getUpdatedAt());
    }
}
