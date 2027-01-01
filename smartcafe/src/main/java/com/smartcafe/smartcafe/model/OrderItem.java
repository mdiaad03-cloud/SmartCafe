package com.smartcafe.smartcafe.model;
import java.util.List;
import org.hibernate.annotations.Nationalized;
import com.smartcafe.smartcafe.tenant.CafeOwned;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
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
@Table(indexes=@Index(name="idx_order_item_order", columnList="order_id"))
public class OrderItem extends CafeOwned {
    @Id 
    @GeneratedValue (strategy = GenerationType.IDENTITY)
    private Integer id;
    private int quantity ;
    private double unitPrice ;
    @Nationalized
    private String note;
    @Nationalized
    private String addedBy;
    // Copied from the menu, so old orders keep the names and options they were ordered with.
    @Nationalized
    private String itemName;
    @Nationalized
    private String itemNameAr;
    @Nationalized
    @Column(name="options_json",length=30000)
    @Convert(converter=ChosenOptionsConverter.class)
    private List<ChosenOption> options=List.of();
    @ManyToOne 
    @JoinColumn (name="order_id")
    private Order order;
    @ManyToOne 
    @JoinColumn (name="menu_item_id")
    private MenuItem menuItem;
}
