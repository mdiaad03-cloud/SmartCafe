package com.smartcafe.smartcafe.model;
import java.time.LocalDateTime;

import com.fasterxml.jackson.annotation.JsonFormat;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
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
@Table (name="Orders")
public class Order {
    @Id 
    @GeneratedValue (strategy = GenerationType.IDENTITY)
    private Integer id ;
    private double total;
    private String status;
    @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'")
    private LocalDateTime createdAt;
    private String paymentStatus = "UNPAID";
    private String paymentMethod;
    @ManyToOne 
    @JoinColumn (name="session_id")
    private TableSession tableSession;

    
}
