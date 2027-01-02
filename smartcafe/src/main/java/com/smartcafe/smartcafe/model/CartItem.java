package com.smartcafe.smartcafe.model;
import org.hibernate.annotations.Nationalized;
import com.smartcafe.smartcafe.tenant.CafeOwned;
import jakarta.persistence.Column;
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
@Table(indexes=@Index(name="idx_cart_item_session", columnList="session_id"))
public class CartItem extends CafeOwned {
    @Id 
    @GeneratedValue (strategy = GenerationType.IDENTITY)
    private Integer id;
    private int quantity ;
    @Nationalized
    private String note;
    @Nationalized
    private String addedBy;
    // The price the guest saw when the item was added, options included.
    private Double unitPrice;
    // Comma separated ids of the chosen menu options.
    @Column(length=1000)
    private String choiceIds;
    @ManyToOne 
    @JoinColumn (name="session_id")
    private TableSession tableSession;
    @ManyToOne 
    @JoinColumn (name="menu_item_id")
    private MenuItem menuItem;
}

