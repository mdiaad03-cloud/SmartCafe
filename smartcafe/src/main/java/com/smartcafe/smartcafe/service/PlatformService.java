package com.smartcafe.smartcafe.service;
import java.util.List;
import com.smartcafe.smartcafe.dto.AuthView;
import com.smartcafe.smartcafe.dto.CafeActivity;
import com.smartcafe.smartcafe.dto.NewCafePayload;
import com.smartcafe.smartcafe.dto.NewCafeView;
import com.smartcafe.smartcafe.dto.OwnerAccessPayload;
import com.smartcafe.smartcafe.dto.OwnerAccessView;
import com.smartcafe.smartcafe.dto.PaymentPayload;
import com.smartcafe.smartcafe.dto.PlatformCafe;
import com.smartcafe.smartcafe.dto.PlatformCafePayload;
import com.smartcafe.smartcafe.dto.PlatformOverview;
import com.smartcafe.smartcafe.model.SubscriptionPayment;
import com.smartcafe.smartcafe.model.SupportEntry;
public interface PlatformService {
    PlatformOverview getOverview();
    List<PlatformCafe> getCafes(String query);
    PlatformCafe updateCafe(Integer id,PlatformCafePayload payload);
    PlatformCafe addPayment(Integer id,PaymentPayload payload);
    List<SubscriptionPayment> getPayments(Integer id);
    // The password in both answers is shown once and can not be read again.
    NewCafeView addCafe(NewCafePayload payload);
    OwnerAccessView renewOwnerAccess(Integer id,OwnerAccessPayload payload);
    CafeActivity getActivity(Integer id);
    AuthView enterCafe(Integer id);
    List<SupportEntry> getSupportEntries(Integer id);
}
