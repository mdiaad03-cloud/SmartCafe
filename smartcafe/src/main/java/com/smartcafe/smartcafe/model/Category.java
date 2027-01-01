package com.smartcafe.smartcafe.model;
import org.hibernate.annotations.Nationalized;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.smartcafe.smartcafe.tenant.CafeOwned;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
@Setter 
@Getter 
@NoArgsConstructor 
@AllArgsConstructor 
@Entity 
public class Category extends CafeOwned {
    @Id 
    @GeneratedValue (strategy = GenerationType.IDENTITY)
    private Integer id;
    @Nationalized
    private String name;
    @Nationalized
    private String nameAr;
    @JsonIgnore
    private Boolean archived;
}
