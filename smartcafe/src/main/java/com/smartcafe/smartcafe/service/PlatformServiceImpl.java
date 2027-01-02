package com.smartcafe.smartcafe.service;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Stream;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.dto.AuthView;
import com.smartcafe.smartcafe.dto.CafeActivity;
import com.smartcafe.smartcafe.dto.NewCafePayload;
import com.smartcafe.smartcafe.dto.NewCafeView;
import com.smartcafe.smartcafe.dto.OwnerAccessPayload;
import com.smartcafe.smartcafe.dto.OwnerAccessView;
import com.smartcafe.smartcafe.dto.PaymentPayload;
import com.smartcafe.smartcafe.dto.PlatformCafe;
import com.smartcafe.smartcafe.dto.PlatformCafePayload;
import com.smartcafe.smartcafe.dto.PlatformOverview;
import com.smartcafe.smartcafe.dto.StaffUser;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.AppUsers;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.model.SubscriptionPayment;
import com.smartcafe.smartcafe.model.SupportEntry;
import com.smartcafe.smartcafe.repository.AppUsersRepository;
import com.smartcafe.smartcafe.repository.CafeRepository;
import com.smartcafe.smartcafe.repository.PlatformStatsRepository;
import com.smartcafe.smartcafe.repository.SubscriptionPaymentRepository;
import com.smartcafe.smartcafe.repository.SupportEntryRepository;
import lombok.AllArgsConstructor;
// Only for SUPER_ADMIN: this is the one service that works across cafes.
@Service
@AllArgsConstructor
public class PlatformServiceImpl implements PlatformService {
    private static final int ACTIVITY_DAYS=30;
    private static final double MAX_AMOUNT=1000000;
    private static final int CHART_DAYS=14;
    private static final int TOP_ITEMS=5;
    private final CafeRepository cafeRepository;
    private final AppUsersRepository appUsersRepository;
    private final SubscriptionPaymentRepository subscriptionPaymentRepository;
    private final SupportEntryRepository supportEntryRepository;
    private final PlatformStatsRepository platformStatsRepository;
    private final CafeService cafeService;
    private final CafeClock cafeClock;
    private final CafeCreator cafeCreator;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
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
        long ordersToday=0;
        double revenueToday=0;
        for(Map.Entry<Integer,PlatformStatsRepository.DayTotals> day:platformStatsRepository.findDay(cafeClock.businessDate()).entrySet()){
            if(!Cafe.FIRST_ID.equals(day.getKey())){
                ordersToday+=day.getValue().orders();
                revenueToday+=day.getValue().revenue();
            }
        }
        return new PlatformOverview(cafes.size(), paying, trials, expired, suspended, mrr, Money.of(platformStatsRepository.sumPaymentsSince(monthStart)).doubleValue(), signups,
            ordersToday, Money.of(revenueToday).doubleValue());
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
    @Override
    @Transactional
    public NewCafeView addCafe(NewCafePayload payload){
        String plan=payload.plan()!=null?payload.plan():Plans.PRO;
        if(!Plans.isPlan(plan)){
            throw new BusinessException("invalid plan");
        }
        String password=Passwords.generate();
        CafeCreator.NewCafe created=cafeCreator.create(payload.cafeName(), payload.ownerName(), payload.phone(), payload.email(), password, plan);
        return new NewCafeView(toViews(List.of(created.cafe())).get(0), created.owner().getEmail(), password);
    }
    @Override
    @Transactional
    public OwnerAccessView renewOwnerAccess(Integer id,OwnerAccessPayload payload){
        if(Cafe.FIRST_ID.equals(id)){
            throw new BusinessException("platform cafe has no separate owner");
        }
        // The cafe row keeps two requests from creating two owners.
        Cafe cafe=lockCafe(id);
        String password=Passwords.generate();
        List<AppUsers> admins=appUsersRepository.findLockedAdmins(cafe.getId());
        if(admins.isEmpty()){
            AppUsers owner=cafeCreator.addOwner(cafe.getId(), payload!=null?payload.ownerName():null, payload!=null?payload.email():null, password);
            return new OwnerAccessView(owner.getEmail(), password);
        }
        AppUsers owner=admins.get(0);
        owner.setPassword(passwordEncoder.encode(password));
        owner.killTokens();
        owner.setActive(true);
        appUsersRepository.save(owner);
        return new OwnerAccessView(owner.getEmail(), password);
    }
    @Override
    @Transactional(readOnly=true)
    public CafeActivity getActivity(Integer id){
        if(!cafeRepository.existsById(id)){
            throw BusinessException.notFound("cafe not found");
        }
        LocalDate today=cafeClock.businessDate();
        LocalDate from=today.minusDays(CHART_DAYS-1);
        Map<LocalDate,PlatformStatsRepository.DayTotals> totals=platformStatsRepository.findDaysOfCafe(id, from, today);
        List<CafeActivity.Day> days=from.datesUntil(today.plusDays(1)).map(date->{
            PlatformStatsRepository.DayTotals day=totals.getOrDefault(date, PlatformStatsRepository.DayTotals.NONE);
            return new CafeActivity.Day(date, Money.of(day.revenue()).doubleValue(), day.orders());
        }).toList();
        PlatformStatsRepository.DayTotals now=totals.getOrDefault(today, PlatformStatsRepository.DayTotals.NONE);
        return new CafeActivity(days.get(days.size()-1), Money.of(now.unpaid()).doubleValue(), now.cancelled(), days,
            platformStatsRepository.findTopItemsOfCafe(id, today.minusDays(ACTIVITY_DAYS-1), today, TOP_ITEMS));
    }
    @Override
    @Transactional
    public AuthView enterCafe(Integer id){
        if(Cafe.FIRST_ID.equals(id)){
            throw new BusinessException("platform cafe has no separate owner");
        }
        Cafe cafe=lockCafe(id);
        StaffUser staff=CurrentStaff.get();
        // A password change that ends this sign-in right now must not leave a support token with the new version behind.
        AppUsers user=appUsersRepository.findById(staff.id()).filter(u->Objects.equals(u.getTokenVersion(), staff.tokenVersion()))
            .orElseThrow(()->new BusinessException(HttpStatus.UNAUTHORIZED, "not signed in"));
        SupportEntry entry=new SupportEntry();
        entry.setCafeId(cafe.getId());
        entry.setEmail(staff.email());
        entry.setCreatedAt(cafeClock.nowUtc());
        supportEntryRepository.save(entry);
        StaffUser support=staff.forSupport(cafe.getId(), cafe.getPlan());
        return new AuthView(jwtService.generateSupportToken(user, cafe.getId()), support.email(), support.name(), support.role(), cafeService.toStatus(cafe));
    }
    @Override
    @Transactional(readOnly=true)
    public List<SupportEntry> getSupportEntries(Integer id){
        if(!cafeRepository.existsById(id)){
            throw BusinessException.notFound("cafe not found");
        }
        return supportEntryRepository.findTop5ByCafeIdOrderByIdDesc(id);
    }
    private Cafe lockCafe(Integer id){
        return cafeRepository.findLockedById(id).orElseThrow(()->BusinessException.notFound("cafe not found"));
    }
    private List<PlatformCafe> toViews(List<Cafe> cafes){
        Map<Integer,AppUsers> owners=new HashMap<>();
        Set<Integer> withOwner=new HashSet<>();
        appUsersRepository.findOwners().forEach(user->{
            owners.putIfAbsent(user.getCafeId(), user);
            if(user.isUsable()){
                withOwner.add(user.getCafeId());
            }
        });
        Map<Integer,Long> tables=platformStatsRepository.countTables();
        Map<Integer,PlatformStatsRepository.OrderActivity> orders=platformStatsRepository.findOrderActivity(cafeClock.businessDate().minusDays(ACTIVITY_DAYS));
        Map<Integer,PlatformStatsRepository.DayTotals> days=platformStatsRepository.findDay(cafeClock.businessDate());
        return cafes.stream().map(cafe->{
            AppUsers owner=owners.get(cafe.getId());
            PlatformStatsRepository.OrderActivity activity=orders.get(cafe.getId());
            PlatformStatsRepository.DayTotals today=days.getOrDefault(cafe.getId(), PlatformStatsRepository.DayTotals.NONE);
            return new PlatformCafe(cafe.getId(), cafe.getSlug(), cafe.getName(), cafe.getNameAr(), cafe.getPhone(), owner!=null?owner.getName():null, owner!=null?owner.getEmail():null,
                cafe.getStatus(), cafe.getPlan(), cafe.isTrial(), cafeService.isActive(cafe), cafe.getPaidUntil(), cafeService.daysLeft(cafe), cafe.getCreatedAt(),
                tables.getOrDefault(cafe.getId(), 0L), activity!=null?activity.recent():0, activity!=null?activity.lastAt():null,
                today.orders(), Money.of(today.revenue()).doubleValue(), withOwner.contains(cafe.getId()));
        }).toList();
    }
}
