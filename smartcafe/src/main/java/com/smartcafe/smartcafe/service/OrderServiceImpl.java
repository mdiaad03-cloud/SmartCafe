package com.smartcafe.smartcafe.service;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.dto.BillView;
import com.smartcafe.smartcafe.dto.OrderItemView;
import com.smartcafe.smartcafe.dto.OrderView;
import com.smartcafe.smartcafe.dto.StaffUser;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.model.CartItem;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.model.OptionChoice;
import com.smartcafe.smartcafe.model.Order;
import com.smartcafe.smartcafe.model.OrderItem;
import com.smartcafe.smartcafe.model.TableSession;
import com.smartcafe.smartcafe.repository.CartItemRepository;
import com.smartcafe.smartcafe.repository.OrderItemRepository;
import com.smartcafe.smartcafe.repository.OrderRepository;
import lombok.AllArgsConstructor;
@Service
@AllArgsConstructor
public class OrderServiceImpl implements OrderService{
    private static final Set<String> STATUSES=Set.of("PENDING","PREPARING","READY","DELIVERED","CANCELLED");
    private static final int OPEN_ORDER_DAYS=2;
    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final CartItemRepository cartItemRepository;
    private final TableSessionService tableSessionService;
    private final CafeService cafeService;
    private final CafeClock cafeClock;
    @Override
    @Transactional
    public OrderView createOrder(String sessionToken){
        // The session row lock makes a double tap wait, and then find an empty cart.
        TableSession tableSession=tableSessionService.lockActiveSession(sessionToken);
        List<CartItem> cartItems=cartItemRepository.findByTableSessionId(tableSession.getId());
        if(cartItems.isEmpty()){
            throw new BusinessException("cart is empty");
        }
        BigDecimal subtotal=Money.ZERO;
        List<OrderItem> orderItems=new ArrayList<>();
        for(CartItem cartItem:cartItems){
            MenuItem menuItem=cartItem.getMenuItem();
            String name=menuItem.getName();
            if(!menuItem.isAvailable()||Boolean.TRUE.equals(menuItem.getArchived())){
                throw new BusinessException(name+" is sold out, please remove it from the cart");
            }
            if(cartItem.getQuantity()<1){
                throw new BusinessException(name+" has an invalid quantity, please remove it from the cart");
            }
            List<OptionChoice> chosen=CartLines.validChoices(cartItem);
            BigDecimal unitPrice=MenuOptions.unitPrice(menuItem, chosen);
            subtotal=subtotal.add(unitPrice.multiply(BigDecimal.valueOf(cartItem.getQuantity())));
            OrderItem orderItem=new OrderItem();
            orderItem.setMenuItem(menuItem);
            orderItem.setItemName(name);
            orderItem.setItemNameAr(menuItem.getNameAr());
            orderItem.setQuantity(cartItem.getQuantity());
            orderItem.setUnitPrice(unitPrice.doubleValue());
            orderItem.setNote(cartItem.getNote());
            orderItem.setAddedBy(cartItem.getAddedBy());
            orderItem.setOptions(MenuOptions.names(chosen));
            orderItems.add(orderItem);
        }
        // The cafe row lock gives every order of the day its own number.
        Cafe cafe=cafeService.lockCurrentCafe();
        BigDecimal service=Money.service(subtotal, cafe.getServiceRate());
        LocalDateTime now=cafeClock.nowUtc();
        LocalDate businessDate=CafeClock.businessDate(now);
        Order order=new Order();
        order.setTableSession(tableSession);
        order.setOrderNumber(orderRepository.findLastNumber(businessDate)+1);
        order.setBusinessDate(businessDate);
        order.setStatus("PENDING");
        order.setCreatedAt(now);
        order.setSubtotal(subtotal.doubleValue());
        order.setServiceAmount(service.doubleValue());
        order.setTotal(subtotal.add(service).doubleValue());
        Order savedOrder=orderRepository.save(order);
        orderItems.forEach(item->item.setOrder(savedOrder));
        orderItems=orderItemRepository.saveAll(orderItems);
        cartItemRepository.deleteAll(cartItems);
        return toView(savedOrder, orderItems);
    }
    @Override
    @Transactional(readOnly=true)
    public List<OrderView> getOrders(LocalDate date){
        LocalDate today=cafeClock.businessDate();
        if(date==null){
            return toViews(orderRepository.findOpenDay(today, today.minusDays(OPEN_ORDER_DAYS)));
        }
        if(!date.equals(today)&&!CurrentStaff.isAdminOrCashier()){
            throw BusinessException.forbidden("not allowed");
        }
        return toViews(orderRepository.findDay(date));
    }
    @Override
    @Transactional(readOnly=true)
    public OrderView getOrder(Integer orderId, String sessionToken){
        if(CurrentStaff.isSignedIn()){
            return toView(orderRepository.findById(orderId).orElseThrow(()->BusinessException.notFound("order not found")));
        }
        TableSession session=tableSessionService.getSession(sessionToken);
        return toView(checkOwner(orderRepository.findById(orderId).orElseThrow(()->BusinessException.notFound("order not found")), session));
    }
    // Status and payment change under a row lock, so a cancel and a payment can not both win.
    @Override
    @Transactional
    public OrderView updateOrderStatus(Integer orderId, String status, String reason){
        if(!STATUSES.contains(status)){
            throw new BusinessException("invalid status");
        }
        boolean cancel="CANCELLED".equals(status);
        if(cancel&&!CurrentStaff.isAdminOrCashier()){
            throw BusinessException.forbidden("not allowed");
        }
        String cancelReason=Texts.orNull(Texts.optional(reason, 200, "reason"));
        Order order=lockOrder(orderId);
        if("CANCELLED".equals(order.getStatus())){
            throw new BusinessException("order is cancelled");
        }
        if(cancel && "PAID".equals(order.getPaymentStatus())){
            throw new BusinessException("paid order can not be cancelled");
        }
        if(cancel && "DELIVERED".equals(order.getStatus())){
            throw new BusinessException("delivered order can not be cancelled");
        }
        order.setStatus(status);
        if(cancel){
            order.setCancelReason(cancelReason);
            order.setCancelledBy(staffName());
        }
        return toView(orderRepository.save(order));
    }
    @Override
    @Transactional
    public OrderView payOrder(Integer orderId, String method, String sessionToken){
        TableSession session=tableSessionService.getSession(sessionToken);
        cafeService.checkAcceptingOrders();
        Order order=checkOwner(lockOrder(orderId), session);
        PaymentMethods.check(method);
        if("PAID".equals(order.getPaymentStatus())){
            throw new BusinessException("order already paid");
        }
        if("CANCELLED".equals(order.getStatus())){
            throw new BusinessException("order is cancelled");
        }
        order.setPaymentStatus("REQUESTED");
        order.setPaymentMethod(method);
        return toView(orderRepository.save(order));
    }
    @Override
    @Transactional
    public OrderView confirmPayment(Integer orderId, String method){
        Order order=lockOrder(orderId);
        if("CANCELLED".equals(order.getStatus())){
            throw new BusinessException("order is cancelled");
        }
        if("PAID".equals(order.getPaymentStatus())){
            return toView(order);
        }
        if(method!=null){
            PaymentMethods.check(method);
            order.setPaymentMethod(method);
        }else if(order.getPaymentMethod()==null){
            order.setPaymentMethod("CASH");
        }
        order.setPaymentStatus("PAID");
        order.setPaidBy(staffName());
        return toView(orderRepository.save(order));
    }
    @Override
    @Transactional(readOnly=true)
    public BillView getBill(String sessionToken){
        TableSession session=tableSessionService.getSession(sessionToken);
        CafeTable table=session.getCafeTable();
        return Bills.build(table!=null?table.getNumber():null, toViews(orderRepository.findBill(session.getId())));
    }
    private Order lockOrder(Integer orderId){
        return orderRepository.findLockedById(orderId).orElseThrow(()->BusinessException.notFound("order not found"));
    }
    private Order checkOwner(Order order,TableSession session){
        if(order.getTableSession()==null||!session.getId().equals(order.getTableSession().getId())){
            throw BusinessException.forbidden("This table session is not yours");
        }
        return order;
    }
    private String staffName(){
        StaffUser staff=CurrentStaff.get();
        return staff!=null?staff.displayName():null;
    }
    private OrderView toView(Order order){
        return toView(order, orderItemRepository.findByOrderIds(List.of(order.getId())));
    }
    private List<OrderView> toViews(List<Order> orders){
        if(orders.isEmpty()){
            return List.of();
        }
        Map<Integer,List<OrderItem>> items=orderItemRepository.findByOrderIds(orders.stream().map(Order::getId).toList()).stream().collect(Collectors.groupingBy(item->item.getOrder().getId()));
        return orders.stream().map(order->toView(order, items.getOrDefault(order.getId(), List.of()))).toList();
    }
    private OrderView toView(Order order,List<OrderItem> items){
        CafeTable table=order.getTableSession()!=null?order.getTableSession().getCafeTable():null;
        double subtotal=order.getSubtotal()!=null?order.getSubtotal():order.getTotal();
        double service=order.getServiceAmount()!=null?order.getServiceAmount():0;
        return new OrderView(order.getId(), order.getOrderNumber(), order.getStatus(), order.getPaymentStatus(), order.getPaymentMethod(), order.getCreatedAt(), subtotal, service, order.getTotal(),
            table!=null?table.getId():null, table!=null?table.getNumber():null, order.getCancelReason(), order.getCancelledBy(), order.getPaidBy(), items.stream().map(this::toItemView).toList());
    }
    private OrderItemView toItemView(OrderItem item){
        MenuItem menuItem=item.getMenuItem();
        String name=item.getItemName()!=null||menuItem==null?item.getItemName():menuItem.getName();
        String nameAr=item.getItemNameAr()!=null||menuItem==null?item.getItemNameAr():menuItem.getNameAr();
        return new OrderItemView(item.getId(), name, nameAr, item.getQuantity(), item.getUnitPrice(), item.getNote(), item.getAddedBy(), item.getOptions(), menuItem!=null?menuItem.getImage():null);
    }
}
