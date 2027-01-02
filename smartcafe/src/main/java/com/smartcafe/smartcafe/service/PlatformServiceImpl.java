package com.smartcafe.smartcafe.service;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.dto.PaymentPayload;
import com.smartcafe.smartcafe.dto.PlatformCafe;
import com.smartcafe.smartcafe.dto.PlatformCafePayload;
import com.smartcafe.smartcafe.dto.PlatformOverview;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.AppUsers;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.model.SubscriptionPayment;
import com.smartcafe.smartcafe.repository.AppUsersRepository;
import com.smartcafe.smartcafe.repository.CafeRepository;
import com.smartcafe.smartcafe.repository.PlatformStatsRepository;
import com.smartcafe.smartcafe.repository.SubscriptionPaymentRepository;
import lombok.AllArgsConstructor;
// Only for SUPER_ADMIN: this is the one service that works across cafes.
@Service
@AllArgsConstructor
public class PlatformServiceImpl implements PlatformService {
    private static final int ACTIVITY_DAYS=30;
    private static final double MAX_AMOUNT=1000000;
    private final CafeRepository cafeRepository;
    private final AppUsersRepository appUsersRepository;
    private final SubscriptionPaymentRepository subscriptionPaymentRepository;
    private final PlatformStatsRepository platformStatsRepository;
    private final CafeService cafeService;
    private final CafeClock cafeClock;
    @Override
    @Transactional(readOnly=true)
    public PlatformOverview getOverview(){
        LocalDateTime monthStart=CafeClock.toUtc(cafeClock.today().withDayOfMonth(1).atStartOfDay());
        // A cafe counts as paying after a real payment, so the platform's own cafe never does.
        Set<Integer> payers=platformStatsRepository.findPayingCafeIds();
        int paying=0;
        int trials=0;
        int expired=0;
        int suspended=0;
        int signups=0;
        double mrr=0;
        List<Cafe> cafes=cafeRepository.findAll();
        for(Cafe cafe:cafes){
            if(!Cafe.FIRST_ID.equals(cafe.getId())&&cafe.getCreatedAt()!=null&&!cafe.getCreatedAt().isBefore(monthStart)){
                signups++;
            }
            if("SUSPENDED".equals(cafe.getStatus())){
                suspended++;
            }else if(!cafeService.isActive(cafe)){
                expired++;
            }else if(cafe.isTrial()){
                trials++;
            }else if(payers.contains(cafe.getId())){
                paying++;
                mrr+=Plans.price(cafe.getPlan());
            }
        }
        return new PlatformOverview(cafes.size(), paying, trials, expired, suspended, mrr, Money.of(platformStatsRepository.sumPaymentsSince(monthStart)).doubleValue(), signups);
    }
    @Override
    @Transactional(readOnly=true)
    public List<PlatformCafe> getCafes(String query){
        String wanted=Texts.clean(query).toLowerCase(Locale.ROOT);
        return toViews(cafeRepository.findAll(Sort.by(Sort.Direction.DESC, "id"))).stream().filter(cafe->wanted.isEmpty()
            ||Stream.of(cafe.slug(), cafe.name(), cafe.nameAr(), cafe.phone(), cafe.ownerName(), cafe.ownerEmail()).anyMatch(text->text!=null&&text.toLowerCase(Locale.ROOT).contains(wanted))).toList();
    }
    @Override
    @Transactional
    public PlatformCafe updateCafe(Integer id,PlatformCafePayload payload){
        Cafe cafe=lockCafe(id);
        if(payload.status()!=null){
            if(!"ACTIVE".equals(payload.status())&&!"SUSPENDED".equals(payload.status())){
                throw new BusinessException("invalid status");
            }
            if(Cafe.FIRST_ID.equals(id)&&"SUSPENDED".equals(payload.status())){
                throw new BusinessException("platform cafe can not be suspended");
            }
            cafe.setStatus(payload.status());
        }
        if(payload.plan()!=null){
            if(!Plans.isPlan(payload.plan())){
                throw new BusinessException("invalid plan");
            }
            cafe.setPlan(payload.plan());
        }
        return toViews(List.of(cafeRepository.saveAndFlush(cafe))).get(0);
    }
    @Override
    @Transactional
    public PlatformCafe addPayment(Integer id,PaymentPayload payload){
        Cafe cafe=lockCafe(id);
        if(payload.months()==null||payload.months()<1||payload.months()>12){
            throw new BusinessException("months must be between 1 and 12");
        }
        if(payload.amount()==null||!Double.isFinite(payload.amount())||payload.amount()<0||payload.amount()>MAX_AMOUNT){
            throw new BusinessException("amount must be between 0 and 1000000");
        }
        LocalDate today=cafeClock.today();
        LocalDate start=cafe.getPaidUntil()!=null&&cafe.getPaidUntil().isAfter(today)?cafe.getPaidUntil():today;
        SubscriptionPayment payment=new SubscriptionPayment();
        payment.setCafeId(cafe.getId());
        payment.setMonths(payload.months());
        payment.setAmount(Money.of(payload.amount()).doubleValue());
        payment.setMethod(PaymentMethods.check(payload.method()));
        payment.setNote(Texts.orNull(Texts.optional(payload.note(), 200, "note")));
        payment.setPaidUntil(start.plusMonths(payload.months()));
        payment.setCreatedAt(cafeClock.nowUtc());
        subscriptionPaymentRepository.save(payment);
        cafe.setPaidUntil(payment.getPaidUntil());
        cafe.setTrial(false);
        return toViews(List.of(cafeRepository.saveAndFlush(cafe))).get(0);
    }
    @Override
    @Transactional(readOnly=true)
    public List<SubscriptionPayment> getPayments(Integer id){
        if(!cafeRepository.existsById(id)){
            throw BusinessException.notFound("cafe not found");
        }
        return subscriptionPaymentRepository.findByCafeIdOrderByIdDesc(id);
    }
    private Cafe lockCafe(Integer id){
        return cafeRepository.findLockedById(id).orElseThrow(()->BusinessException.notFound("cafe not found"));
    }
    private List<PlatformCafe> toViews(List<Cafe> cafes){
        Map<Integer,AppUsers> owners=new HashMap<>();
        appUsersRepository.findOwners().forEach(user->owners.putIfAbsent(user.getCafeId(), user));
        Map<Integer,Long> tables=platformStatsRepository.countTables();
        Map<Integer,PlatformStatsRepository.OrderActivity> orders=platformStatsRepository.findOrderActivity(cafeClock.businessDate().minusDays(ACTIVITY_DAYS));
        return cafes.stream().map(cafe->{
            AppUsers owner=owners.get(cafe.getId());
            PlatformStatsRepository.OrderActivity activity=orders.get(cafe.getId());
            return new PlatformCafe(cafe.getId(), cafe.getSlug(), cafe.getName(), cafe.getNameAr(), cafe.getPhone(), owner!=null?owner.getName():null, owner!=null?owner.getEmail():null,
                cafe.getStatus(), cafe.getPlan(), cafe.isTrial(), cafeService.isActive(cafe), cafe.getPaidUntil(), cafeService.daysLeft(cafe), cafe.getCreatedAt(),
                tables.getOrDefault(cafe.getId(), 0L), activity!=null?activity.recent():0, activity!=null?activity.lastAt():null);
        }).toList();
    }
}
