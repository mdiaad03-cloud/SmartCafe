package com.smartcafe.smartcafe.service;
import com.smartcafe.smartcafe.dto.CafeInfo;
import com.smartcafe.smartcafe.dto.CafeSettings;
import com.smartcafe.smartcafe.dto.CafeSettingsPayload;
import com.smartcafe.smartcafe.dto.CafeStatus;
import com.smartcafe.smartcafe.model.Cafe;
public interface CafeService {
    Cafe getCurrentCafe();
    Cafe lockCurrentCafe();
    Cafe checkAcceptingOrders();
    CafeInfo getInfo();
    CafeSettings getSettings();
    CafeSettings updateSettings(CafeSettingsPayload payload);
    CafeInfo toInfo(Cafe cafe);
    CafeStatus toStatus(Cafe cafe);
    boolean isActive(Cafe cafe);
    long daysLeft(Cafe cafe);
}
