package com.smartcafe.smartcafe.config;
import java.time.Clock;
import java.util.EnumMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import com.smartcafe.smartcafe.exception.BusinessException;
import lombok.RequiredArgsConstructor;
// Token buckets in memory, which is enough for one server instance.
@Component
@RequiredArgsConstructor
public class RateLimiter {
    static final int MAX_KEYS=10000;
    private final RateLimitProperties properties;
    private final Clock clock;
    private final Map<RateLimit,LinkedHashMap<String,Bucket>> buckets=new EnumMap<>(RateLimit.class);
    private static class Bucket {
        double tokens;
        long usedAt;
    }
    public synchronized void check(RateLimit kind,String key){
        if(!properties.isEnabled()){
            return;
        }
        RateLimitProperties.Limit limit=properties.getLimits().get(kind);
        long now=clock.millis();
        long period=limit.getPer().toMillis();
        LinkedHashMap<String,Bucket> keys=buckets.computeIfAbsent(kind, k->new LinkedHashMap<>(16, 0.75f, true));
        removeOld(keys, now-period);
        Bucket bucket=keys.get(key);
        if(bucket==null){
            bucket=new Bucket();
            bucket.tokens=limit.getCount();
            keys.put(key, bucket);
        }else{
            bucket.tokens=Math.min(limit.getCount(), bucket.tokens+(double)Math.max(0, now-bucket.usedAt)*limit.getCount()/period);
        }
        bucket.usedAt=now;
        if(bucket.tokens<1){
            throw new BusinessException(HttpStatus.TOO_MANY_REQUESTS, "too many requests");
        }
        bucket.tokens--;
    }
    public synchronized void reset(RateLimit kind,String key){
        LinkedHashMap<String,Bucket> keys=buckets.get(kind);
        if(keys!=null){
            keys.remove(key);
        }
    }
    public synchronized void clear(){
        buckets.clear();
    }
    synchronized int size(RateLimit kind){
        return buckets.containsKey(kind)?buckets.get(kind).size():0;
    }
    // The map is ordered by last use. A bucket that was not used for a whole period is full again and can go.
    private void removeOld(LinkedHashMap<String,Bucket> keys,long before){
        Iterator<Bucket> oldest=keys.values().iterator();
        while(oldest.hasNext()){
            Bucket bucket=oldest.next();
            if(bucket.usedAt>before&&keys.size()<MAX_KEYS){
                return;
            }
            oldest.remove();
        }
    }
}
