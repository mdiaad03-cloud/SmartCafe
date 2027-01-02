package com.smartcafe.smartcafe.repository;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import com.smartcafe.smartcafe.dto.CafeActivity;
import lombok.AllArgsConstructor;
// Numbers over all cafes in plain SQL, which Hibernate's tenant filter does not touch. Only PlatformService may use it.
@Repository
@AllArgsConstructor
public class PlatformStatsRepository {
    // The same rules as the reports: a cancelled order is no order, and only paid orders are revenue.
    private static final String DAY_TOTALS="sum(case when status='CANCELLED' then 0 else 1 end),sum(case when status='CANCELLED' then 1 else 0 end),"
        +"sum(case when status='CANCELLED' then 0 when payment_status='PAID' then total else 0 end),sum(case when status='CANCELLED' or payment_status='PAID' then 0 else total end)";
    private final JdbcTemplate jdbcTemplate;
    public record OrderActivity(long recent,LocalDateTime lastAt){}
    public record DayTotals(long orders,int cancelled,double revenue,double unpaid){
        public static final DayTotals NONE=new DayTotals(0, 0, 0, 0);
    }
    public Map<Integer,Long> countTables(){
        Map<Integer,Long> counts=new HashMap<>();
        jdbcTemplate.query("select cafe_id,count(*) from cafe_table where archived is null or archived=? group by cafe_id", rs->{
            counts.put(rs.getInt(1), rs.getLong(2));
        }, false);
        return counts;
    }
    public Map<Integer,OrderActivity> findOrderActivity(LocalDate since){
        Map<Integer,OrderActivity> activity=new HashMap<>();
        jdbcTemplate.query("select cafe_id,sum(case when business_date>=? then 1 else 0 end),max(created_at) from orders group by cafe_id", rs->{
            activity.put(rs.getInt(1), new OrderActivity(rs.getLong(2), rs.getObject(3, LocalDateTime.class)));
        }, since);
        return activity;
    }
    // One business day of every cafe that had orders.
    public Map<Integer,DayTotals> findDay(LocalDate date){
        Map<Integer,DayTotals> cafes=new HashMap<>();
        jdbcTemplate.query("select cafe_id,"+DAY_TOTALS+" from orders where business_date=? group by cafe_id", rs->{
            cafes.put(rs.getInt(1), toDayTotals(rs));
        }, date);
        return cafes;
    }
    public Map<LocalDate,DayTotals> findDaysOfCafe(Integer cafeId,LocalDate from,LocalDate to){
        Map<LocalDate,DayTotals> days=new HashMap<>();
        jdbcTemplate.query("select business_date,"+DAY_TOTALS+" from orders where cafe_id=? and business_date between ? and ? group by business_date", rs->{
            days.put(rs.getObject(1, LocalDate.class), toDayTotals(rs));
        }, cafeId, from, to);
        return days;
    }
    private static DayTotals toDayTotals(ResultSet rs) throws SQLException{
        return new DayTotals(rs.getLong(2), rs.getInt(3), rs.getDouble(4), rs.getDouble(5));
    }
    // OrderItemRepository.findTop for one cafe. An item goes by the name of its latest order.
    public List<CafeActivity.Item> findTopItemsOfCafe(Integer cafeId,LocalDate from,LocalDate to,int limit){
        return jdbcTemplate.query("select n.item_name,n.item_name_ar,t.quantity from (select max(i.id) as last_id,sum(i.quantity) as quantity,sum(i.quantity*i.unit_price) as total from order_item i join orders o on o.id=i.order_id"
            +" where i.cafe_id=? and o.cafe_id=? and o.business_date between ? and ? and o.status<>'CANCELLED' group by i.menu_item_id order by sum(i.quantity) desc,sum(i.quantity*i.unit_price) desc,max(i.id) offset 0 rows fetch next ? rows only) t"
            +" join order_item n on n.id=t.last_id and n.cafe_id=? order by t.quantity desc,t.total desc,t.last_id",
            (rs,row)->new CafeActivity.Item(rs.getString(1), rs.getString(2), rs.getLong(3)), cafeId, cafeId, from, to, limit, cafeId);
    }
    public Set<Integer> findPayingCafeIds(){
        return new HashSet<>(jdbcTemplate.queryForList("select distinct cafe_id from subscription_payment where amount>0", Integer.class));
    }
    public double sumPaymentsSince(LocalDateTime since){
        Double sum=jdbcTemplate.queryForObject("select coalesce(sum(amount),0) from subscription_payment where created_at>=?", Double.class, since);
        return sum!=null?sum:0;
    }
}
