package com.smartcafe.smartcafe.service;
import java.util.Set;
import com.smartcafe.smartcafe.exception.BusinessException;
// The same methods for guest orders and for cafe subscriptions.
final class PaymentMethods {
    private static final Set<String> METHODS=Set.of("CASH","CARD","WALLET","INSTAPAY");
    private PaymentMethods(){
    }
    static String check(String method){
        if(method==null||!METHODS.contains(method)){
            throw new BusinessException("invalid payment method");
        }
        return method;
    }
}
