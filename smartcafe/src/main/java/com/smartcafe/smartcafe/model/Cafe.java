package com.smartcafe.smartcafe.model;
import java.time.LocalDate;
import java.time.LocalDateTime;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.Nationalized;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
@Entity
@Setter
@Getter
@NoArgsConstructor
@AllArgsConstructor
@DynamicUpdate
public class Cafe {
    // The platform owner's own cafe. It holds everything that existed before the SaaS upgrade.
    public static final Integer FIRST_ID=1;
    public static final int GRACE_DAYS=3;
    @Id
    @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Integer id;
    @Column(unique=true,nullable=false,length=60)
    private String slug;
    @Nationalized
    @Column(nullable=false)
    private String name;
    @Nationalized
    private String nameAr;
    private String phone;
    private String logo;
    private String accentColor;
    private double serviceRate;
    private String instapayHandle;
    private boolean bookingEnabled;
    // PLAN is a reserved word in SQL Server.
    @Column(name="plan_name")
    private String plan;
    private boolean trial;
    private String status;
    private LocalDate paidUntil;
    private LocalDateTime createdAt;
    // Where the daily message goes, and the last business day one was sent for.
    private String whatsapp;
    private LocalDate messageDate;
    public boolean acceptsOrders(LocalDate today){
        return "ACTIVE".equals(status)&&paidUntil!=null&&!today.isAfter(paidUntil.plusDays(GRACE_DAYS));
    }
}
