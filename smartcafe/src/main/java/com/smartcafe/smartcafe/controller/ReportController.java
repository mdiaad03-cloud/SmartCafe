package com.smartcafe.smartcafe.controller;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.smartcafe.smartcafe.dto.ReportSummary;
import com.smartcafe.smartcafe.service.ReportService;
import lombok.AllArgsConstructor;
@RestController
@RequestMapping("/api/reports")
@AllArgsConstructor
public class ReportController {
    private final ReportService reportService;
    @GetMapping("/summary")
    public ReportSummary getSummary(@RequestParam LocalDate from,@RequestParam LocalDate to){
        return reportService.getSummary(from,to);
    }
    @GetMapping("/orders.csv")
    public ResponseEntity<byte[]> getOrdersCsv(@RequestParam LocalDate from,@RequestParam LocalDate to){
        byte[] csv=reportService.getOrdersCsv(from,to);
        return ResponseEntity.ok()
                .contentType(new MediaType("text","csv",StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION,ContentDisposition.attachment().filename("orders-"+from+"-"+to+".csv").build().toString())
                .body(csv);
    }
}
