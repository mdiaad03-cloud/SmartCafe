package com.smartcafe.smartcafe.service;
import java.time.LocalDate;
import com.smartcafe.smartcafe.dto.ReportSummary;
public interface ReportService {
    ReportSummary getSummary(LocalDate from, LocalDate to);
    byte[] getOrdersCsv(LocalDate from, LocalDate to);
}
