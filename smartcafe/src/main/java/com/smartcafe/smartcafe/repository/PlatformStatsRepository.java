package com.smartcafe.smartcafe.repository;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import lombok.AllArgsConstructor;
// Numbers over all cafes in plain SQL, which Hibernate's tenant filter does not touch. Only PlatformService may use it.
@Repository
@AllArgsConstructor
public class PlatformStatsRepository {
    private final JdbcTemplate jdbcTemplate;
    public record OrderActivity(long recent,LocalDateTime lastAt){}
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
    public Set<Integer> findPayingCafeIds(){
        return new HashSet<>(jdbcTemplate.queryForList("select distinct cafe_id from subscription_payment where amount>0", Integer.class));
    }
    public double sumPaymentsSince(LocalDateTime since){
        Double sum=jdbcTemplate.queryForObject("select coalesce(sum(amount),0) from subscription_payment where created_at>=?", Double.class, since);
        return sum!=null?sum:0;
    }
}
