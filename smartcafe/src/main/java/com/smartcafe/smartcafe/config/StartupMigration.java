package com.smartcafe.smartcafe.config;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.data.domain.Limit;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import com.smartcafe.smartcafe.model.AppUsers;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.model.Order;
import com.smartcafe.smartcafe.model.OrderItem;
import com.smartcafe.smartcafe.model.Role;
import com.smartcafe.smartcafe.repository.AppUsersRepository;
import com.smartcafe.smartcafe.repository.CafeRepository;
import com.smartcafe.smartcafe.repository.MenuImageRepository;
import com.smartcafe.smartcafe.repository.OrderItemRepository;
import com.smartcafe.smartcafe.repository.OrderRepository;
import com.smartcafe.smartcafe.service.CafeClock;
import com.smartcafe.smartcafe.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
// Brings data from before the SaaS upgrade into cafe 1. It only fills what is empty, so it is safe on every start.
// It runs before the web server takes requests: otherwise a very early sign-up could become cafe 1 and own the old data.
@Component
@RequiredArgsConstructor
public class StartupMigration implements SmartInitializingSingleton {
    private static final Logger log=LoggerFactory.getLogger(StartupMigration.class);
    private static final int BATCH=500;
    private final CafeRepository cafeRepository;
    private final AppUsersRepository appUsersRepository;
    private final MenuImageRepository menuImageRepository;
    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final PlatformTransactionManager transactionManager;
    private final JdbcTemplate jdbcTemplate;
    private final CafeClock cafeClock;
    @Value("${app.admin.email:admin@smartcafe.com}")
    private String adminEmail;
    @Override
    public void afterSingletonsInstantiated(){
        run();
    }
    public void run(){
        TenantContext.run(TenantContext.ROOT, ()->{
            TransactionTemplate transaction=new TransactionTemplate(transactionManager);
            transaction.executeWithoutResult(status->addFirstCafe());
            transaction.executeWithoutResult(status->upgradeUsers());
            menuImageRepository.assignCafe(Cafe.FIRST_ID);
            int items=0;
            int done;
            // Names first: they do not depend on anything, and the order step reads the same items.
            while((done=count(transaction, this::nameItems))>0){
                items+=done;
            }
            int orders=0;
            while((done=count(transaction, this::upgradeOrders))>0){
                orders+=done;
            }
            if(items+orders>0){
                log.info("Upgraded {} orders and {} order items from before the SaaS version", orders, items);
            }
        });
    }
    private static int count(TransactionTemplate transaction,java.util.function.IntSupplier step){
        Integer done=transaction.execute(status->step.getAsInt());
        return done!=null?done:0;
    }
    private void addFirstCafe(){
        if(cafeRepository.existsById(Cafe.FIRST_ID)){
            return;
        }
        Cafe cafe=new Cafe();
        cafe.setSlug("demo");
        cafe.setName("Smart Cafe");
        cafe.setNameAr("سمارت كافيه");
        cafe.setServiceRate(0.12);
        cafe.setBookingEnabled(true);
        cafe.setPlan("PRO");
        cafe.setTrial(false);
        cafe.setStatus("ACTIVE");
        cafe.setPaidUntil(LocalDate.of(2099, 12, 31));
        cafe.setCreatedAt(cafeClock.nowUtc());
        cafe=cafeRepository.saveAndFlush(cafe);
        if(!Cafe.FIRST_ID.equals(cafe.getId())){
            // An earlier start that failed half way used up id 1 of the sequence.
            jdbcTemplate.update("update cafe set id=? where id=?", Cafe.FIRST_ID, cafe.getId());
        }
    }
    private void upgradeUsers(){
        appUsersRepository.assignCafe(Cafe.FIRST_ID);
        String owner=AdminSeeder.normalize(adminEmail);
        for(AppUsers user:appUsersRepository.findAll()){
            String email=AdminSeeder.normalize(user.getEmail());
            if(!email.equals(user.getEmail())&&!appUsersRepository.existsByEmail(email)){
                user.setEmail(email);
            }
            if(user.getAccessRole()==null&&user.getRole()!=null){
                user.changeAccessRole(owner.equals(email)?"SUPER_ADMIN":user.getRole()==Role.ADMIN?"ADMIN":"BARISTA");
            }
        }
    }
    private int nameItems(){
        List<OrderItem> items=orderItemRepository.findWithoutName(Limit.of(BATCH));
        for(OrderItem item:items){
            item.setItemName(item.getMenuItem().getName());
            item.setItemNameAr(item.getMenuItem().getNameAr());
        }
        return items.size();
    }
    private int upgradeOrders(){
        List<Order> orders=orderRepository.findWithoutBusinessDate(Limit.of(BATCH));
        if(orders.isEmpty()){
            return 0;
        }
        Map<Integer,List<OrderItem>> items=orderItemRepository.findByOrderIds(orders.stream().map(Order::getId).toList()).stream().collect(Collectors.groupingBy(item->item.getOrder().getId()));
        Map<String,Integer> lastNumbers=new HashMap<>();
        for(Order order:orders){
            LocalDate businessDate=CafeClock.businessDate(order.getCreatedAt());
            Integer last=lastNumbers.computeIfAbsent(order.getCafeId()+" "+businessDate, key->orderRepository.findLastNumberOfCafe(order.getCafeId(), businessDate));
            lastNumbers.put(order.getCafeId()+" "+businessDate, last+1);
            order.setOrderNumber(last+1);
            order.setBusinessDate(businessDate);
            if(order.getSubtotal()==null){
                BigDecimal total=BigDecimal.valueOf(order.getTotal());
                BigDecimal subtotal=items.getOrDefault(order.getId(), List.of()).stream().map(item->BigDecimal.valueOf(item.getUnitPrice()).multiply(BigDecimal.valueOf(item.getQuantity()))).reduce(BigDecimal.ZERO, BigDecimal::add);
                // The total is what the guest paid, so it stays. Without matching items it is all subtotal.
                if(subtotal.signum()<=0||subtotal.compareTo(total)>0){
                    subtotal=total;
                }
                order.setSubtotal(subtotal.doubleValue());
                order.setServiceAmount(total.subtract(subtotal).doubleValue());
            }
        }
        return orders.size();
    }
}
