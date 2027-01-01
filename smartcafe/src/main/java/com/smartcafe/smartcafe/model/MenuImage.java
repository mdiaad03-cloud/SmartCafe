package com.smartcafe.smartcafe.model;
import com.fasterxml.jackson.annotation.JsonIgnore;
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
public class MenuImage {
    @Id 
    @GeneratedValue (strategy = GenerationType.UUID)
    private String id;
    private String contentType;
    @JsonIgnore
    @Column(length=500000)
    private byte[] data;
}
