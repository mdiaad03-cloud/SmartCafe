package com.smartcafe.smartcafe.model;
import java.util.List;
import org.hibernate.annotations.Nationalized;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.smartcafe.smartcafe.tenant.CafeOwned;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
@Entity 
@Setter 
@Getter 
@NoArgsConstructor 
@AllArgsConstructor 
public class MenuItem extends CafeOwned {
    @Id 
    @GeneratedValue (strategy = GenerationType.IDENTITY)
    private Integer id;
    @Nationalized
    private String name;
    @Nationalized
    private String nameAr;
    @JsonIgnore
    private Boolean archived;
    private double price;
    // What one piece costs the cafe. Never in JSON: guests get menu items.
    @JsonIgnore
    private Double cost;
    private String image;
    private boolean available ;
    @Nationalized
    @Column(name="options_json",length=60000)
    @Convert(converter=OptionGroupsConverter.class)
    private List<OptionGroup> options=List.of();
    @ManyToOne ()
    @JoinColumn (name="category_id")
    private Category category;
}
