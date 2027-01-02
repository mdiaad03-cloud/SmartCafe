package com.smartcafe.smartcafe.controller;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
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
import com.smartcafe.smartcafe.service.PlatformService;
import lombok.AllArgsConstructor;
@RestController
@RequestMapping("/api/admin")
@AllArgsConstructor
public class PlatformController {
    private final PlatformService platformService;
    @GetMapping("/overview")
    public PlatformOverview getOverview(){
        return platformService.getOverview();
    }
    @GetMapping("/cafes")
    public List<PlatformCafe> getCafes(@RequestParam(required=false) String query){
        return platformService.getCafes(query);
    }
    @PutMapping("/cafes/{id}")
    public PlatformCafe updateCafe(@PathVariable Integer id,@RequestBody PlatformCafePayload payload){
        return platformService.updateCafe(id,payload);
    }
    @PostMapping("/cafes/{id}/payments")
    public PlatformCafe addPayment(@PathVariable Integer id,@RequestBody PaymentPayload payload){
        return platformService.addPayment(id,payload);
    }
    @GetMapping("/cafes/{id}/payments")
    public List<SubscriptionPayment> getPayments(@PathVariable Integer id){
        return platformService.getPayments(id);
    }
    @PostMapping("/cafes")
    public NewCafeView addCafe(@RequestBody NewCafePayload payload){
        return platformService.addCafe(payload);
    }
    @PostMapping("/cafes/{id}/owner-access")
    public OwnerAccessView renewOwnerAccess(@PathVariable Integer id,@RequestBody(required=false) OwnerAccessPayload payload){
        return platformService.renewOwnerAccess(id,payload);
    }
    @GetMapping("/cafes/{id}/activity")
    public CafeActivity getActivity(@PathVariable Integer id){
        return platformService.getActivity(id);
    }
    @PostMapping("/cafes/{id}/support")
    public AuthView enterCafe(@PathVariable Integer id){
        return platformService.enterCafe(id);
    }
    @GetMapping("/cafes/{id}/support")
    public List<SupportEntry> getSupportEntries(@PathVariable Integer id){
        return platformService.getSupportEntries(id);
    }
}
