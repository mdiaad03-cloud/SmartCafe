package com.smartcafe.smartcafe.model;
import org.hibernate.annotations.Nationalized;
import com.smartcafe.smartcafe.tenant.CafeOwned;
import jakarta.persistence.*;
import lombok.*;
import java.time.*;
@Entity 
@Setter 
@Getter 
@AllArgsConstructor 
@NoArgsConstructor 
public class Booking extends CafeOwned {
    @Id 
    @GeneratedValue (strategy = GenerationType.IDENTITY)
    private Integer id;
    @Nationalized
    private String customerName ;
    private String phone;
    private LocalDate bookingDate  ;
    private LocalTime startTime;
    private LocalTime endTime;
    private  int partySize;
    private String status;
    @Transient
    private String cancelToken;
    @ManyToOne
    @JoinColumn (name="table_id")
    private CafeTable cafeTable;
}
