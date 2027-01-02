package com.smartcafe.smartcafe.tenant;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.TenantId;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.PrePersist;
import lombok.Getter;
import lombok.Setter;
// Every row that belongs to one cafe. Hibernate fills cafe_id and adds it to every query, update and delete.
// The column default puts rows that existed before the SaaS upgrade in cafe 1.
@MappedSuperclass
@Getter
@Setter
public abstract class CafeOwned {
    @TenantId
    @ColumnDefault("1")
    @JsonIgnore
    private Integer cafeId;
    @PrePersist
    void requireCafe(){
        if(TenantContext.isWriteBlocked()){
            throw new IllegalStateException("a request without a cafe can not write");
        }
    }
}
