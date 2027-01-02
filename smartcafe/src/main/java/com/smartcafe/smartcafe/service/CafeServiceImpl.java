package com.smartcafe.smartcafe.service;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.temporal.ChronoUnit;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.config.UltraMsgProperties;
import com.smartcafe.smartcafe.dto.CafeInfo;
import com.smartcafe.smartcafe.dto.CafeSettings;
import com.smartcafe.smartcafe.dto.CafeSettingsPayload;
import com.smartcafe.smartcafe.dto.CafeStatus;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.repository.CafeRepository;
import com.smartcafe.smartcafe.tenant.TenantContext;
import lombok.AllArgsConstructor;
@Service
@AllArgsConstructor
public class CafeServiceImpl implements CafeService {
    private static final Pattern COLOR=Pattern.compile("#[0-9A-Fa-f]{6}");
    private static final Pattern INSTAPAY=Pattern.compile("[A-Za-z0-9._@+-]{1,60}");
    private static final double MAX_SERVICE_RATE=0.30;
    private final CafeRepository cafeRepository;
    private final MenuImages menuImages;
    private final CafeClock cafeClock;
    private final UltraMsgProperties ultraMsg;
    @Override
    public Cafe getCurrentCafe(){
        return cafeRepository.findById(TenantContext.get()).orElseThrow(()->BusinessException.notFound("cafe not found"));
    }
    @Override
    public Cafe lockCurrentCafe(){
        return cafeRepository.findLockedById(TenantContext.get()).orElseThrow(()->BusinessException.notFound("cafe not found"));
    }
    // An ended subscription stops only guests, so staff can finish open orders. A suspended cafe takes no orders from anybody.
    @Override
    public Cafe checkAcceptingOrders(){
        Cafe cafe=getCurrentCafe();
        if("SUSPENDED".equals(cafe.getStatus())||(!CurrentStaff.isSignedIn()&&!isActive(cafe))){
            throw new BusinessException(HttpStatus.LOCKED, "cafe is not accepting orders");
        }
        return cafe;
    }
    @Override
    @Transactional(readOnly=true)
    public CafeInfo getInfo(){
        return toInfo(getCurrentCafe());
    }
    @Override
    @Transactional(readOnly=true)
    public CafeSettings getSettings(){
        return toSettings(getCurrentCafe());
    }
    @Override
    @Transactional
    public CafeSettings updateSettings(CafeSettingsPayload payload){
        Cafe cafe=lockCurrentCafe();
        String name=Texts.required(payload.name(), 80, "name");
        String nameAr=Texts.optional(payload.nameAr(), 80, "name");
        String phone=Texts.clean(payload.phone()).isEmpty()?null:Texts.phone(payload.phone());
        // A client that does not send the number leaves it as it is. Empty clears it.
        String whatsapp=payload.whatsapp()==null?cafe.getWhatsapp():Texts.clean(payload.whatsapp()).isEmpty()?null:Texts.phone(payload.whatsapp());
        String accentColor=Texts.orNull(Texts.clean(payload.accentColor()));
        if(accentColor!=null&&!COLOR.matcher(accentColor).matches()){
            throw new BusinessException("invalid color");
        }
        String instapayHandle=Texts.orNull(Texts.clean(payload.instapayHandle()));
        if(instapayHandle!=null&&!INSTAPAY.matcher(instapayHandle).matches()){
            throw new BusinessException("invalid instapay handle");
        }
        Double serviceRate=payload.serviceRate();
        if(serviceRate==null||!Double.isFinite(serviceRate)||serviceRate<0||serviceRate>MAX_SERVICE_RATE){
            throw new BusinessException("service rate must be between 0 and 0.30");
        }
        String oldLogo=cafe.getLogo();
        String logo=Texts.orNull(Texts.clean(payload.logo()));
        if(logo!=null&&!logo.equals(oldLogo)&&!menuImages.isOwn(logo)){
            throw new BusinessException("invalid image");
        }
        cafe.setName(name);
        cafe.setNameAr(nameAr);
        cafe.setPhone(phone);
        cafe.setWhatsapp(whatsapp);
        cafe.setAccentColor(accentColor);
        cafe.setInstapayHandle(instapayHandle);
        cafe.setServiceRate(BigDecimal.valueOf(serviceRate).setScale(4, RoundingMode.HALF_UP).doubleValue());
        cafe.setLogo(logo);
        if(payload.bookingEnabled()!=null){
            cafe.setBookingEnabled(payload.bookingEnabled());
        }
        cafe=cafeRepository.saveAndFlush(cafe);
        if(oldLogo!=null&&!oldLogo.equals(logo)){
            menuImages.deleteIfUnused(oldLogo);
        }
        return toSettings(cafe);
    }
    @Override
    public CafeInfo toInfo(Cafe cafe){
        return new CafeInfo(cafe.getSlug(), cafe.getName(), cafe.getNameAr(), cafe.getLogo(), cafe.getAccentColor(), cafe.getServiceRate(), cafe.getPhone(), cafe.getInstapayHandle(), cafe.isBookingEnabled(), isActive(cafe));
    }
    private CafeSettings toSettings(Cafe cafe){
        return new CafeSettings(cafe.getSlug(), cafe.getName(), cafe.getNameAr(), cafe.getLogo(), cafe.getAccentColor(), cafe.getServiceRate(), cafe.getPhone(), cafe.getInstapayHandle(), cafe.isBookingEnabled(), isActive(cafe), cafe.getPlan(), cafe.isTrial(), cafe.getPaidUntil(), daysLeft(cafe), cafe.getStatus(), cafe.getWhatsapp(), ultraMsg.isOn());
    }
    @Override
    public CafeStatus toStatus(Cafe cafe){
        return new CafeStatus(cafe.getId(), cafe.getSlug(), cafe.getName(), cafe.getNameAr(), cafe.getPlan(), cafe.isTrial(), isActive(cafe), cafe.getStatus(), cafe.getPaidUntil(), daysLeft(cafe));
    }
    @Override
    public boolean isActive(Cafe cafe){
        return cafe.acceptsOrders(cafeClock.today());
    }
    @Override
    public long daysLeft(Cafe cafe){
        return ChronoUnit.DAYS.between(cafeClock.today(), cafe.getPaidUntil());
    }
}
