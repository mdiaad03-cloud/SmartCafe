package com.smartcafe.smartcafe.service;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.dto.ReportItem;
import com.smartcafe.smartcafe.dto.ReportOrder;
import com.smartcafe.smartcafe.dto.ReportProfit;
import com.smartcafe.smartcafe.dto.ReportSummary;
import com.smartcafe.smartcafe.dto.ReportTopItem;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.OrderItem;
import com.smartcafe.smartcafe.repository.OrderItemRepository;
import com.smartcafe.smartcafe.repository.OrderRepository;
import lombok.AllArgsConstructor;
@Service
@AllArgsConstructor
public class ReportServiceImpl implements ReportService {
    private static final int MAX_DAYS=92;
    private static final int TOP_ITEMS=10;
    private static final DateTimeFormatter TIME=DateTimeFormatter.ofPattern("HH:mm");
    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    @Override
    @Transactional(readOnly=true)
    public ReportSummary getSummary(LocalDate from, LocalDate to){
        checkRange(from, to);
        return summarize(from, to);
    }
    @Override
    @Transactional(readOnly=true)
    public ReportSummary summarize(LocalDate from, LocalDate to){
        long days=ChronoUnit.DAYS.between(from, to)+1;
        List<ReportOrder> all=orderRepository.findReport(from, to);
        List<ReportOrder> orders=all.stream().filter(order->!order.isCancelled()).toList();
        List<ReportOrder> paid=orders.stream().filter(ReportOrder::isPaid).toList();
        List<ReportOrder> cancelled=all.stream().filter(ReportOrder::isCancelled).toList();
        BigDecimal revenue=sum(paid, ReportOrder::total);
        BigDecimal average=paid.isEmpty()?Money.ZERO:revenue.divide(BigDecimal.valueOf(paid.size()), 2, RoundingMode.HALF_UP);
        List<ReportOrder> before=orderRepository.findReport(from.minusDays(days), from.minusDays(1)).stream().filter(order->!order.isCancelled()).toList();
        ReportSummary.Previous previous=new ReportSummary.Previous(sum(before.stream().filter(ReportOrder::isPaid).toList(), ReportOrder::total).doubleValue(), before.size());
        ReportProfit profit=orderItemRepository.findProfit(from, to);
        return new ReportSummary(from, to, revenue.doubleValue(), orders.size(), paid.size(), average.doubleValue(),
            sum(orders.stream().filter(order->!order.isPaid()).toList(), ReportOrder::total).doubleValue(), sum(paid, ReportOrder::serviceAmount).doubleValue(),
            cancelled.size(), sum(cancelled, ReportOrder::total).doubleValue(), byMethod(paid), byDay(orders, from, to), byHour(orders), topItems(from, to), cancellations(cancelled), previous,
            profit.profit()==null?null:Money.of(profit.profit()).doubleValue(), profit.uncostedCount()==null?0:profit.uncostedCount());
    }
    private List<ReportSummary.MethodTotal> byMethod(List<ReportOrder> paid){
        Map<String,List<ReportOrder>> groups=paid.stream().collect(Collectors.groupingBy(order->order.paymentMethod()!=null?order.paymentMethod():"CASH", TreeMap::new, Collectors.toList()));
        return groups.entrySet().stream().map(e->new ReportSummary.MethodTotal(e.getKey(), sum(e.getValue(), ReportOrder::total).doubleValue(), e.getValue().size()))
            .sorted(Comparator.comparingDouble(ReportSummary.MethodTotal::total).reversed()).toList();
    }
    // Every day of the range is listed, also days without orders. total is revenue, count is all orders that were not cancelled.
    private List<ReportSummary.DayTotal> byDay(List<ReportOrder> orders,LocalDate from,LocalDate to){
        Map<LocalDate,List<ReportOrder>> groups=orders.stream().collect(Collectors.groupingBy(ReportOrder::businessDate));
        return from.datesUntil(to.plusDays(1)).map(date->{
            List<ReportOrder> day=groups.getOrDefault(date, List.of());
            return new ReportSummary.DayTotal(date, sum(day.stream().filter(ReportOrder::isPaid).toList(), ReportOrder::total).doubleValue(), day.size());
        }).toList();
    }
    private List<ReportSummary.HourCount> byHour(List<ReportOrder> orders){
        int[] counts=new int[24];
        for(ReportOrder order:orders){
            if(order.createdAt()!=null){
                counts[CafeClock.toLocal(order.createdAt()).getHour()]++;
            }
        }
        List<ReportSummary.HourCount> hours=new ArrayList<>();
        for(int hour=0;hour<counts.length;hour++){
            hours.add(new ReportSummary.HourCount(hour, counts[hour]));
        }
        return hours;
    }
    private List<ReportSummary.TopItem> topItems(LocalDate from,LocalDate to){
        List<ReportTopItem> top=orderItemRepository.findTop(from, to, Limit.of(TOP_ITEMS));
        Map<Integer,OrderItem> latest=orderItemRepository.findAllById(top.stream().map(ReportTopItem::lastItemId).toList()).stream().collect(Collectors.toMap(OrderItem::getId, item->item));
        return top.stream().map(row->{
            OrderItem item=latest.get(row.lastItemId());
            return new ReportSummary.TopItem(item.getItemName(), item.getItemNameAr(), row.quantity(), Money.of(row.total()).doubleValue());
        }).toList();
    }
    private List<ReportSummary.Cancellation> cancellations(List<ReportOrder> cancelled){
        List<ReportSummary.Cancellation> list=new ArrayList<>(cancelled.stream().map(order->new ReportSummary.Cancellation(order.number(), order.businessDate(), order.total(), order.cancelledBy(), order.cancelReason())).toList());
        Collections.reverse(list);
        return list;
    }
    @Override
    @Transactional(readOnly=true)
    public byte[] getOrdersCsv(LocalDate from, LocalDate to){
        checkRange(from, to);
        StringBuilder csv=new StringBuilder("\uFEFF");
        addRow(csv, "Date", "Number", "Time", "Table", "Status", "Payment", "Method", "Items", "Subtotal", "Service", "Total", "Paid by", "Cancelled by", "Cancel reason");
        from.datesUntil(to.plusDays(1)).forEach(date->{
            Map<Integer,List<ReportItem>> items=orderItemRepository.findReport(date).stream().collect(Collectors.groupingBy(ReportItem::orderId));
            for(ReportOrder order:orderRepository.findReport(date, date)){
                String names=items.getOrDefault(order.id(), List.of()).stream().map(item->item.quantity()+"x "+item.name()).collect(Collectors.joining(", "));
                addRow(csv, order.businessDate(), order.number(), time(order.createdAt()), order.tableNumber(), order.status(), order.paymentStatus(), order.paymentMethod(), names,
                    Money.of(order.subtotal()), Money.of(order.serviceAmount()), Money.of(order.total()), order.paidBy(), order.cancelledBy(), order.cancelReason());
            }
        });
        return csv.toString().getBytes(StandardCharsets.UTF_8);
    }
    private static String time(LocalDateTime createdAt){
        return createdAt==null?"":TIME.format(CafeClock.toLocal(createdAt));
    }
    private static void addRow(StringBuilder csv,Object... cells){
        for(int i=0;i<cells.length;i++){
            csv.append(i==0?"":",").append(cell(cells[i]));
        }
        csv.append("\r\n");
    }
    // Spreadsheets run text that starts with these characters as a formula.
    static String cell(Object value){
        String text=value==null?"":value.toString();
        if(!text.isEmpty()&&"=+-@\t\r\n".indexOf(text.charAt(0))>=0){
            text="'"+text;
        }
        return "\""+text.replace("\"", "\"\"")+"\"";
    }
    private static long checkRange(LocalDate from,LocalDate to){
        CurrentStaff.requirePro();
        long days=ChronoUnit.DAYS.between(from, to)+1;
        if(days<1||from.getYear()<2000||to.getYear()>2200){
            throw new BusinessException("invalid date range");
        }
        if(days>MAX_DAYS){
            throw new BusinessException("date range must be at most "+MAX_DAYS+" days");
        }
        return days;
    }
    private static BigDecimal sum(List<ReportOrder> orders,Function<ReportOrder,Double> value){
        return orders.stream().map(order->Money.of(value.apply(order))).reduce(Money.ZERO, BigDecimal::add);
    }
}
