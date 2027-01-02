package com.smartcafe.smartcafe.service;
import java.util.List;
import com.smartcafe.smartcafe.dto.ServiceRequestView;
public interface ServiceRequestService {
    ServiceRequestView addRequest(String type,String sessionToken);
    List<ServiceRequestView> getOpenRequests();
    ServiceRequestView finishRequest(Integer id);
}
