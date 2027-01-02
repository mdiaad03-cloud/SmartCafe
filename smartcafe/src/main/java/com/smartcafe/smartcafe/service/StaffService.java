package com.smartcafe.smartcafe.service;
import java.util.List;
import com.smartcafe.smartcafe.dto.StaffPayload;
import com.smartcafe.smartcafe.dto.StaffView;
public interface StaffService {
    List<StaffView> getStaff();
    StaffView addStaff(StaffPayload payload);
    StaffView updateStaff(Integer id,StaffPayload payload);
}
