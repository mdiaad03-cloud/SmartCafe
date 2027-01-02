package com.smartcafe.smartcafe.tenant;
import java.util.Optional;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;
import com.smartcafe.smartcafe.dto.StaffUser;
import com.smartcafe.smartcafe.repository.AppUsersRepository;
import com.smartcafe.smartcafe.repository.CafeRepository;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
import com.smartcafe.smartcafe.repository.TableSessionRepository;
import com.smartcafe.smartcafe.service.JwtService;
import com.smartcafe.smartcafe.service.StaffRoles;
import lombok.AllArgsConstructor;
// Answers one question for the request filter: which cafe does this request belong to?
// It has to look in every cafe to know that, so it is the only request code that runs as ROOT. It returns ids only.
@Component
@AllArgsConstructor
public class TenantLookup {
    private final AppUsersRepository appUsersRepository;
    private final CafeRepository cafeRepository;
    private final CafeTableRepository cafeTableRepository;
    private final TableSessionRepository tableSessionRepository;
    private final JwtService jwtService;
    public Optional<StaffUser> findStaff(String jwt){
        return jwtService.readToken(jwt).flatMap(token->appUsersRepository.findStaffUser(token.userId())
            .filter(staff->staff.role()!=null&&!Boolean.FALSE.equals(staff.active()))
            .filter(staff->token.version()==(staff.tokenVersion()!=null?staff.tokenVersion():0))
            .filter(staff->StaffRoles.worksOnPlan(staff.role(), staff.plan())));
    }
    public Optional<Integer> findCafeByQrToken(String qrToken){
        return asRoot(()->cafeTableRepository.findCafeIdByQrToken(qrToken));
    }
    public Optional<Integer> findCafeBySession(String sessionToken){
        return asRoot(()->tableSessionRepository.findCafeIdByAccessToken(sessionToken));
    }
    public Optional<Integer> findCafeBySlug(String slug){
        return cafeRepository.findIdBySlug(slug);
    }
    private <T> T asRoot(Supplier<T> work){
        return TenantContext.call(TenantContext.ROOT, work);
    }
}
