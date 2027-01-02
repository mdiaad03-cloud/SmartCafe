package com.smartcafe.smartcafe.service;
import java.time.LocalDateTime;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.MenuImage;
import com.smartcafe.smartcafe.repository.CafeRepository;
import com.smartcafe.smartcafe.repository.MenuImageRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
import com.smartcafe.smartcafe.tenant.TenantContext;
// Uploaded photos of the current cafe, used by menu items and by the cafe logo.
// The cafe row lock makes uploads, clean-up and choosing a photo wait for each other.
@Component
class MenuImages {
    static final String PATH=MenuImageRepository.PATH;
    private static final int UNUSED_HOURS=24;
    private final MenuImageRepository menuImageRepository;
    private final MenuItemRepository menuItemRepository;
    private final CafeRepository cafeRepository;
    private final CafeClock cafeClock;
    private final int maxPerCafe;
    MenuImages(MenuImageRepository menuImageRepository,MenuItemRepository menuItemRepository,CafeRepository cafeRepository,CafeClock cafeClock,@Value("${app.images.max-per-cafe:300}") int maxPerCafe){
        this.menuImageRepository=menuImageRepository;
        this.menuItemRepository=menuItemRepository;
        this.cafeRepository=cafeRepository;
        this.cafeClock=cafeClock;
        this.maxPerCafe=maxPerCafe;
    }
    String save(String contentType,byte[] data){
        Integer cafeId=TenantContext.get();
        cafeRepository.findLockedById(cafeId);
        LocalDateTime now=cafeClock.nowUtc();
        menuImageRepository.deleteUnused(cafeId, now.minusHours(UNUSED_HOURS));
        if(menuImageRepository.countByCafeId(cafeId)>=maxPerCafe){
            throw new BusinessException("image storage is full");
        }
        MenuImage image=new MenuImage();
        image.setContentType(contentType);
        image.setData(data);
        image.setCafeId(cafeId);
        image.setCreatedAt(now);
        return PATH+menuImageRepository.save(image).getId();
    }
    boolean isUploaded(String url){
        return url.startsWith(PATH);
    }
    boolean isOwn(String url){
        if(!isUploaded(url)){
            return false;
        }
        cafeRepository.findLockedById(TenantContext.get());
        return menuImageRepository.existsByIdAndCafeId(url.substring(PATH.length()), TenantContext.get());
    }
    void deleteIfUnused(String url){
        if(isUploaded(url)&&!menuItemRepository.existsByImage(url)&&!cafeRepository.existsByIdAndLogo(TenantContext.get(), url)){
            menuImageRepository.deleteByIdAndCafeId(url.substring(PATH.length()), TenantContext.get());
        }
    }
}
