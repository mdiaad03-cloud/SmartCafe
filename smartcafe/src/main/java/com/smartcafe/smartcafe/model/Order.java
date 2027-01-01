package com.smartcafe.smartcafe.model;
import java.time.LocalDate;
import java.time.LocalDateTime;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.Nationalized;
import com.smartcafe.smartcafe.tenant.CafeOwned;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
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
@Table (name="Orders",indexes={
    @Index(name="idx_orders_cafe_day", columnList="cafe_id,business_date"),
    @Index(name="idx_orders_session", columnList="session_id")})
public class Order extends CafeOwned {
    @Id 
    @GeneratedValue (strategy = GenerationType.IDENTITY)
    private Integer id ;
    // Restarts at 1 every business day of a cafe. This is the number people see.
    private Integer orderNumber;
    private LocalDate businessDate;
    private Double subtotal;
    private Double serviceAmount;
    private double total;
    private String status;
    private LocalDateTime createdAt;
    private String paymentStatus = "UNPAID";
    private String paymentMethod;
    @Nationalized
    private String paidBy;
    @Nationalized
    private String cancelledBy;
    @Nationalized
    private String cancelReason;
    @ManyToOne 
    @JoinColumn (name="session_id")
    private TableSession tableSession;
}
