package com.smartcafe.smartcafe.tenant;
import java.util.Map;
import org.hibernate.cfg.MultiTenancySettings;
import org.hibernate.context.spi.CurrentTenantIdentifierResolver;
import org.springframework.boot.hibernate.autoconfigure.HibernatePropertiesCustomizer;
import org.springframework.stereotype.Component;
@Component
public class CafeTenantResolver implements CurrentTenantIdentifierResolver<Integer>,HibernatePropertiesCustomizer {
    @Override
    public Integer resolveCurrentTenantIdentifier(){
        return TenantContext.get();
    }
    @Override
    public boolean validateExistingCurrentSessions(){
        return false;
    }
    @Override
    public boolean isRoot(Integer cafeId){
        return TenantContext.ROOT.equals(cafeId);
    }
    @Override
    public void customize(Map<String,Object> properties){
        properties.put(MultiTenancySettings.MULTI_TENANT_IDENTIFIER_RESOLVER, this);
    }
}
