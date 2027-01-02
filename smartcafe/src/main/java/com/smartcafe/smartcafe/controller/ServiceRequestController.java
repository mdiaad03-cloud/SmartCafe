package com.smartcafe.smartcafe.controller;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.smartcafe.smartcafe.config.RateLimit;
import com.smartcafe.smartcafe.config.RateLimited;
import com.smartcafe.smartcafe.dto.ServiceRequestPayload;
import com.smartcafe.smartcafe.dto.ServiceRequestView;
import com.smartcafe.smartcafe.service.ServiceRequestService;
import lombok.AllArgsConstructor;
@RestController
@RequestMapping("/api/service-requests")
@AllArgsConstructor
public class ServiceRequestController {
    private final ServiceRequestService serviceRequestService;
    @RateLimited(RateLimit.SERVICE_REQUEST)
    @PostMapping
    public ServiceRequestView addRequest(@RequestBody ServiceRequestPayload payload,@RequestHeader(value="X-Session-Token",required=false) String sessionToken){
        return serviceRequestService.addRequest(payload.type(),sessionToken);
    }
    @GetMapping
    public List<ServiceRequestView> getOpenRequests(){
        return serviceRequestService.getOpenRequests();
    }
    @PutMapping("/{id}/done")
    public ServiceRequestView finishRequest(@PathVariable Integer id){
        return serviceRequestService.finishRequest(id);
    }
}
