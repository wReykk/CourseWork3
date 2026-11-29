package ua.kpi.resonance.admin;

import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.user.User;
import ua.kpi.resonance.user.UserRepository;

@Service
@Transactional
public class UserAdminService {

    private final UserRepository users;

    public UserAdminService(UserRepository users) {
        this.users = users;
    }

    @Transactional(readOnly = true)
    public List<AdminUserDto> list() {
        return users.findAll(Sort.by("createdAt", "id")).stream().map(AdminUserDto::from).toList();
    }

    public AdminUserDto setBlocked(UUID actingAdminId, UUID userId, boolean blocked) {
        if (blocked && actingAdminId.equals(userId)) {
            throw ApiException.badRequest("Адміністратор не може заблокувати самого себе");
        }
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("Користувача"));
        user.setBlocked(blocked);
        return AdminUserDto.from(user);
    }
}
