package com.smartcafe.smartcafe.tenant;
import java.util.function.Supplier;
// The cafe the current thread works for. Hibernate reads it when it opens a session.
public final class TenantContext {
    // A request that belongs to no cafe: it sees nothing and may write nothing.
    public static final Integer NONE=0;
    // Sees every cafe. Only for startup code and TenantLookup.
    public static final Integer ROOT=-1;
    private static final ThreadLocal<Integer> CURRENT=new ThreadLocal<>();
    private TenantContext(){
    }
    public static Integer get(){
        Integer cafeId=CURRENT.get();
        return cafeId!=null?cafeId:NONE;
    }
    public static void set(Integer cafeId){
        CURRENT.set(cafeId);
    }
    public static void clear(){
        CURRENT.remove();
    }
    static boolean isWriteBlocked(){
        return NONE.equals(CURRENT.get());
    }
    public static <T> T call(Integer cafeId,Supplier<T> work){
        Integer previous=CURRENT.get();
        CURRENT.set(cafeId);
        try{
            return work.get();
        }finally{
            if(previous==null){
                CURRENT.remove();
            }else{
                CURRENT.set(previous);
            }
        }
    }
    public static void run(Integer cafeId,Runnable work){
        call(cafeId, ()->{
            work.run();
            return null;
        });
    }
}
