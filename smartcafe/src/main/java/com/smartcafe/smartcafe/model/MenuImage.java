package com.smartcafe.smartcafe.model;
import java.time.LocalDateTime;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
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
@Table(indexes=@Index(name="idx_menu_image_cafe", columnList="cafe_id"))
public class MenuImage {
    @Id 
    @GeneratedValue (strategy = GenerationType.UUID)
    private String id;
    private String contentType;
    @JsonIgnore
    private Integer cafeId;
    // Empty for photos from before the SaaS version. Those are never cleaned up.
    @JsonIgnore
    private LocalDateTime createdAt;
    @JsonIgnore
    @Column(length=500000)
    private byte[] data;
}
