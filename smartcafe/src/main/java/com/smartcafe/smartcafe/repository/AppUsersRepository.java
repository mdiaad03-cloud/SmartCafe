package com.smartcafe.smartcafe.repository;

import com.smartcafe.smartcafe.dto.StaffUser;
import com.smartcafe.smartcafe.model.AppUsers;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

// Users are not a tenant entity: every query for one cafe names the cafe itself.
public interface AppUsersRepository extends JpaRepository<AppUsers,Integer> {

    Optional<AppUsers> findByEmail(String email);
    boolean existsByEmail(String email);
    @Query("select new com.smartcafe.smartcafe.dto.StaffUser(u.id,u.name,u.email,u.accessRole,u.active,u.tokenVersion,c.id,c.plan) from AppUsers u join Cafe c on c.id=u.cafeId where u.id=:id")
    Optional<StaffUser> findStaffUser(Integer id);
    @Query("select u from AppUsers u where u.cafeId=:cafeId and u.accessRole is not null and u.accessRole<>'SUPER_ADMIN' order by u.id")
    List<AppUsers> findStaff(Integer cafeId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from AppUsers u where u.id=:id")
    Optional<AppUsers> findLockedById(Integer id);
    // The first one of a cafe is its owner. Someone switched off comes last, so access never goes back to them while another admin runs the cafe.
    @Query("select u from AppUsers u where u.accessRole in ('ADMIN','SUPER_ADMIN') order by case when u.active=false then 1 else 0 end,u.id")
    List<AppUsers> findOwners();
    // The same order as findOwners.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from AppUsers u where u.cafeId=:cafeId and u.accessRole='ADMIN' order by case when u.active=false then 1 else 0 end,u.id")
    List<AppUsers> findLockedAdmins(Integer cafeId);
    @Transactional
    @Modifying
    @Query("update AppUsers u set u.cafeId=:cafeId where u.cafeId is null")
    int assignCafe(Integer cafeId);
}
