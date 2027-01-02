package com.smartcafe.smartcafe.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.Nationalized;

@Entity
@Table(name = "app_users")
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@DynamicUpdate
public class AppUsers {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    @Nationalized
    private  String name;
    @Column(unique = true,nullable = false)
    private String email;
    @Column(nullable = false)
    private String password;
    // Kept for the old database column and its check constraint. The code decides by accessRole only.
    @Enumerated(EnumType.STRING)
    private Role role;
    private String accessRole;
    private Integer cafeId;
    private Boolean active;
    private Integer tokenVersion;
    public boolean isUsable(){
        return accessRole!=null&&cafeId!=null&&!Boolean.FALSE.equals(active);
    }
    public int currentTokenVersion(){
        return tokenVersion!=null?tokenVersion:0;
    }
    public void changeAccessRole(String newRole){
        accessRole=newRole;
        role="ADMIN".equals(newRole)||"SUPER_ADMIN".equals(newRole)?Role.ADMIN:Role.USER;
    }
    public void killTokens(){
        tokenVersion=currentTokenVersion()+1;
    }
}
