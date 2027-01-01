package com.smartcafe.smartcafe.service;
import java.util.List;
import com.smartcafe.smartcafe.dto.PaymentPayload;
import com.smartcafe.smartcafe.dto.PlatformCafe;
import com.smartcafe.smartcafe.dto.PlatformCafePayload;
import com.smartcafe.smartcafe.dto.PlatformOverview;
import com.smartcafe.smartcafe.model.SubscriptionPayment;
public interface PlatformService {
    PlatformOverview getOverview();
    List<PlatformCafe> getCafes(String query);
    PlatformCafe updateCafe(Integer id,PlatformCafePayload payload);
    PlatformCafe addPayment(Integer id,PaymentPayload payload);
    List<SubscriptionPayment> getPayments(Integer id);
}
