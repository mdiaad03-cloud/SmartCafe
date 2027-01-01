package com.smartcafe.smartcafe.model;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Transient;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
@Entity 
@Setter 
@Getter 
@NoArgsConstructor 
@AllArgsConstructor 
public class TableSession {
    @Id 
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    private String status ;
    @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'")
    private LocalDateTime createdAt;
    @JsonIgnore
    private String accessToken;
    @Transient
    private String sessionToken;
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
