package com.smartcafe.smartcafe.controller;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.smartcafe.smartcafe.dto.StaffPayload;
import com.smartcafe.smartcafe.dto.StaffView;
import com.smartcafe.smartcafe.service.StaffService;
import lombok.AllArgsConstructor;
@RestController
@RequestMapping("/api/staff")
@AllArgsConstructor
public class StaffController {
    private final StaffService staffService;
    @GetMapping
    public List<StaffView> getStaff(){
        return staffService.getStaff();
    }
    @PostMapping
    public StaffView addStaff(@RequestBody StaffPayload payload){
        return staffService.addStaff(payload);
    }
    @PutMapping("/{id}")
    public StaffView updateStaff(@PathVariable Integer id,@RequestBody StaffPayload payload){
        return staffService.updateStaff(id,payload);
    }
}
