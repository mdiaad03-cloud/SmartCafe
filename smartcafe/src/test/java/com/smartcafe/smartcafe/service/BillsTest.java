package com.smartcafe.smartcafe.service;
import static org.junit.jupiter.api.Assertions.*;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.Test;
import com.smartcafe.smartcafe.dto.BillView;
import com.smartcafe.smartcafe.dto.OrderItemView;
import com.smartcafe.smartcafe.dto.OrderView;
public class BillsTest {
    private OrderItemView item(String addedBy,double unitPrice,int quantity){
        return new OrderItemView(1, "Item", "", quantity, unitPrice, null, addedBy, List.of(), null);
    }
    private OrderView order(String paymentStatus,double rate,OrderItemView... items){
        BigDecimal subtotal=Money.ZERO;
        for(OrderItemView item:items){
            subtotal=subtotal.add(Money.of(item.unitPrice()).multiply(BigDecimal.valueOf(item.quantity())));
        }
        BigDecimal service=Money.service(subtotal, rate);
        return new OrderView(1, 1, "PENDING", paymentStatus, null, null, subtotal.doubleValue(), service.doubleValue(), subtotal.add(service).doubleValue(), 1, 1, null, null, null, List.of(items));
    }
    private BigDecimal sum(List<BillView.Person> people,java.util.function.ToDoubleFunction<BillView.Person> value){
        return people.stream().map(p->BigDecimal.valueOf(value.applyAsDouble(p))).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
    private void assertExact(BillView bill){
        assertEquals(0, sum(bill.people(), BillView.Person::total).compareTo(BigDecimal.valueOf(bill.total())), bill::toString);
        assertEquals(0, sum(bill.people(), BillView.Person::service).compareTo(BigDecimal.valueOf(bill.service())), bill::toString);
        assertEquals(0, sum(bill.people(), BillView.Person::subtotal).compareTo(BigDecimal.valueOf(bill.subtotal())), bill::toString);
        assertEquals(0, BigDecimal.valueOf(bill.paid()).add(BigDecimal.valueOf(bill.due())).compareTo(BigDecimal.valueOf(bill.total())), bill::toString);
    }
    @Test
    void threeEqualPeople_shareTheRoundingRemainder(){
        // 3 x 33.33 = 99.99, service 12.00: 4.00 each. With 3 x 33.35 = 100.05 service is 12.01: one pays a piaster more.
        BillView even=Bills.build(1, List.of(order("UNPAID", 0.12, item("A", 33.33, 1), item("B", 33.33, 1), item("C", 33.33, 1))));
        assertEquals(List.of(37.33, 37.33, 37.33), even.people().stream().map(BillView.Person::total).toList());
        assertExact(even);
        BillView odd=Bills.build(1, List.of(order("UNPAID", 0.12, item("A", 33.35, 1), item("B", 33.35, 1), item("C", 33.35, 1))));
        assertEquals(12.01, odd.service());
        assertEquals(List.of(4.01, 4.0, 4.0), odd.people().stream().map(BillView.Person::service).toList());
        assertExact(odd);
    }
    @Test
    void paidAndDue_overSeveralOrders(){
        BillView bill=Bills.build(7, List.of(order("PAID", 0.12, item("A", 50, 2)), order("REQUESTED", 0.12, item("B", 20, 1), item("A", 30, 1))));
        assertEquals(7, bill.tableNumber());
        assertEquals(150, bill.subtotal());
        assertEquals(18, bill.service());
        assertEquals(168, bill.total());
        assertEquals(112, bill.paid());
        assertEquals(56, bill.due());
        assertEquals(new BillView.Person("A", 130, 15.6, 145.6), bill.people().get(0));
        assertEquals(new BillView.Person("B", 20, 2.4, 22.4), bill.people().get(1));
        assertExact(bill);
    }
    @Test
    void emptyBill_andOldItemsWithoutName(){
        BillView empty=Bills.build(1, List.of());
        assertEquals(0, empty.total());
        assertTrue(empty.people().isEmpty());
        BillView old=Bills.build(1, List.of(order("UNPAID", 0.12, item(null, 10, 1))));
        assertEquals("", old.people().get(0).name());
        assertExact(old);
        // An order whose items do not explain its subtotal still adds up.
        OrderView broken=new OrderView(1, 1, "PENDING", "UNPAID", null, null, 30, 3, 33, 1, 1, null, null, null, List.of(item("A", 10, 1)));
        assertExact(Bills.build(1, List.of(broken)));
    }
    @Test
    void randomBills_alwaysAddUp(){
        Random random=new Random(42);
        for(int i=0;i<2000;i++){
            List<OrderView> orders=new ArrayList<>();
            double rate=random.nextInt(31)/100.0;
            for(int o=0;o<1+random.nextInt(4);o++){
                OrderItemView[] items=new OrderItemView[1+random.nextInt(5)];
                for(int n=0;n<items.length;n++){
                    items[n]=item("P"+random.nextInt(4), (1+random.nextInt(30000))/100.0, 1+random.nextInt(5));
                }
                orders.add(order(random.nextBoolean()?"PAID":"UNPAID", rate, items));
            }
            assertExact(Bills.build(1, orders));
        }
    }
}
