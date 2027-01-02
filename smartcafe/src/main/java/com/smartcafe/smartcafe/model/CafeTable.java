package com.smartcafe.smartcafe.model;
import java.util.UUID;
import org.hibernate.annotations.DynamicUpdate;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.smartcafe.smartcafe.tenant.CafeOwned;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import lombok.*;
@Entity 
@Setter 
@Getter 
@AllArgsConstructor 
@NoArgsConstructor 
@DynamicUpdate
public class CafeTable extends CafeOwned {
    @Id 
    @GeneratedValue (strategy = GenerationType.IDENTITY)
    private Integer id;
    private int number;
    private int seats;
    @JsonIgnore
    @Column(unique = true)
    private String qrToken;
    private String status;
    @JsonIgnore
    private Boolean archived;
    @PrePersist 
    public void generatedToken(){
        qrToken=UUID.randomUUID().toString();
    }
}
