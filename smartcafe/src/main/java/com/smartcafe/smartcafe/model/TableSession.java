package com.smartcafe.smartcafe.model;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import com.smartcafe.smartcafe.tenant.CafeOwned;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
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
@Table(indexes={
    @Index(name="idx_table_session_token", columnList="access_token"),
    @Index(name="idx_table_session_table", columnList="table_id,status")})
public class TableSession extends CafeOwned {
    @Id 
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    private String status ;
    private LocalDateTime createdAt;
    private String accessToken;
    @PrePersist
    public void setcreatedAt(){
        if(this.createdAt == null){
            this.createdAt = LocalDateTime.now(ZoneOffset.UTC);
        }
        if(this.accessToken == null){
            this.accessToken = UUID.randomUUID().toString();
        }
    }
    @ManyToOne 
    @JoinColumn (name="table_id")
    private CafeTable cafeTable;
}
