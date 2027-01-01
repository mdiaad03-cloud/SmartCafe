package com.smartcafe.smartcafe.service;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import com.smartcafe.smartcafe.dto.BillView;
import com.smartcafe.smartcafe.dto.OrderItemView;
import com.smartcafe.smartcafe.dto.OrderView;
// Splits a table's bill by who added each item. Works in piasters so the shares add up exactly.
final class Bills {
    private Bills(){
    }
    static BillView build(Integer tableNumber,List<OrderView> orders){
        BigDecimal subtotal=sum(orders, OrderView::subtotal);
        BigDecimal service=sum(orders, OrderView::serviceAmount);
        BigDecimal total=sum(orders, OrderView::total);
        BigDecimal paid=sum(orders.stream().filter(order->"PAID".equals(order.paymentStatus())).toList(), OrderView::total);
        // Items of orders from before the upgrade have no name on them. They are under "".
        Map<String,Long> byPerson=new LinkedHashMap<>();
        for(OrderView order:orders){
            for(OrderItemView item:order.items()){
                byPerson.merge(item.addedBy()!=null?item.addedBy():"", cents(Money.of(item.unitPrice()))*item.quantity(), Long::sum);
            }
        }
        long unnamed=cents(subtotal)-byPerson.values().stream().mapToLong(Long::longValue).sum();
        if(unnamed!=0){
            byPerson.merge("", unnamed, Long::sum);
        }
        return new BillView(tableNumber, orders, subtotal.doubleValue(), service.doubleValue(), total.doubleValue(), paid.doubleValue(), total.subtract(paid).doubleValue(), split(byPerson, cents(total)-cents(subtotal)));
    }
    // Everyone pays service by their part of the subtotal. Piasters left by rounding down go to the largest remainders.
    private static List<BillView.Person> split(Map<String,Long> byPerson,long service){
        List<String> names=new ArrayList<>(byPerson.keySet());
        long base=byPerson.values().stream().mapToLong(Long::longValue).sum();
        long[] shares=new long[names.size()];
        long[] remainders=new long[names.size()];
        long left=service;
        for(int i=0;i<shares.length&&base>0;i++){
            long weighted=service*byPerson.get(names.get(i));
            shares[i]=Math.floorDiv(weighted, base);
            remainders[i]=Math.floorMod(weighted, base);
            left-=shares[i];
        }
        List<Integer> order=new ArrayList<>();
        for(int i=0;i<shares.length;i++){
            order.add(i);
        }
        order.sort(Comparator.comparingLong((Integer i)->remainders[i]).reversed());
        for(int i=0;left>0&&i<order.size();i++){
            long extra=base>0?1:left;
            shares[order.get(i)]+=extra;
            left-=extra;
        }
        List<BillView.Person> people=new ArrayList<>();
        for(int i=0;i<shares.length;i++){
            long own=byPerson.get(names.get(i));
            people.add(new BillView.Person(names.get(i), money(own), money(shares[i]), money(own+shares[i])));
        }
        return people;
    }
    private static BigDecimal sum(List<OrderView> orders,Function<OrderView,Double> value){
        return orders.stream().map(order->Money.of(value.apply(order))).reduce(Money.ZERO, BigDecimal::add);
    }
    private static long cents(BigDecimal amount){
        return amount.movePointRight(2).longValueExact();
    }
    private static double money(long cents){
        return BigDecimal.valueOf(cents, 2).doubleValue();
    }
}
