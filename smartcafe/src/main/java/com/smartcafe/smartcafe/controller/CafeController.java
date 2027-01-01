package com.smartcafe.smartcafe.controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.smartcafe.smartcafe.dto.CafeInfo;
import com.smartcafe.smartcafe.dto.CafeSettings;
import com.smartcafe.smartcafe.dto.CafeSettingsPayload;
import com.smartcafe.smartcafe.service.CafeService;
import lombok.AllArgsConstructor;
@RestController
@RequestMapping("/api/cafe")
@AllArgsConstructor
public class CafeController {
    private final CafeService cafeService;
    @GetMapping
    public CafeInfo getCafe(){
        return cafeService.getInfo();
    }
    @GetMapping("/settings")
    public CafeSettings getSettings(){
        return cafeService.getSettings();
    }
    @PutMapping("/settings")
    public CafeSettings updateSettings(@RequestBody CafeSettingsPayload payload){
        return cafeService.updateSettings(payload);
    }
}
