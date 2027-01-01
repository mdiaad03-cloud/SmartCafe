package com.smartcafe.smartcafe.service;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.dto.StaffPayload;
import com.smartcafe.smartcafe.dto.StaffView;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.AppUsers;
import com.smartcafe.smartcafe.repository.AppUsersRepository;
import com.smartcafe.smartcafe.tenant.TenantContext;
import lombok.AllArgsConstructor;
@Service
@AllArgsConstructor
public class StaffServiceImpl implements StaffService {
    private final AppUsersRepository appUsersRepository;
    private final PasswordEncoder passwordEncoder;
    @Override
    @Transactional(readOnly=true)
    public List<StaffView> getStaff(){
        CurrentStaff.requirePro();
        return appUsersRepository.findStaff(TenantContext.get()).stream().map(this::toView).toList();
    }
    @Override
    @Transactional
    public StaffView addStaff(StaffPayload payload){
        CurrentStaff.requirePro();
        AppUsers user=new AppUsers();
        user.setName(Texts.required(payload.name(), 80, "name"));
        user.setEmail(Texts.email(payload.email()));
        user.changeAccessRole(StaffRoles.assignable(payload.role()));
        String password=Texts.password(payload.password());
        if(appUsersRepository.existsByEmail(user.getEmail())){
            throw BusinessException.conflict("email already used");
        }
        user.setPassword(passwordEncoder.encode(password));
        user.setCafeId(TenantContext.get());
        user.setActive(true);
        user.setTokenVersion(0);
        try{
            return toView(appUsersRepository.saveAndFlush(user));
        }catch(DataIntegrityViolationException e){
            throw BusinessException.conflict("email already used");
        }
    }
    @Override
    @Transactional
    public StaffView updateStaff(Integer id,StaffPayload payload){
        CurrentStaff.requirePro();
        AppUsers user=appUsersRepository.findLockedById(id)
            .filter(u->TenantContext.get().equals(u.getCafeId())&&u.getAccessRole()!=null&&!"SUPER_ADMIN".equals(u.getAccessRole()))
            .orElseThrow(()->BusinessException.notFound("user not found"));
        String name=Texts.required(payload.name(), 80, "name");
        String role=StaffRoles.assignable(payload.role());
        boolean active=payload.active()!=null?payload.active():!Boolean.FALSE.equals(user.getActive());
        boolean newPassword=payload.password()!=null&&!payload.password().isEmpty();
        // Your own password goes through change-password, which asks for the current one.
        if(user.getId().equals(CurrentStaff.get().id())&&(!active||newPassword||!role.equals(user.getAccessRole()))){
            throw new BusinessException("you can not change your own access");
        }
        if(newPassword){
            user.setPassword(passwordEncoder.encode(Texts.password(payload.password())));
        }
        if(newPassword||(!active&&!Boolean.FALSE.equals(user.getActive()))){
            user.killTokens();
        }
        user.setName(name);
        user.changeAccessRole(role);
        user.setActive(active);
        return toView(appUsersRepository.save(user));
    }
    private StaffView toView(AppUsers user){
        return new StaffView(user.getId(), user.getName(), user.getEmail(), user.getAccessRole(), !Boolean.FALSE.equals(user.getActive()));
    }
}
