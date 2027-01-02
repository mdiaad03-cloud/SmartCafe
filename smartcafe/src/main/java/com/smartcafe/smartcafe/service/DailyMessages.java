package com.smartcafe.smartcafe.service;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.Duration;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import com.smartcafe.smartcafe.config.UltraMsgProperties;
import com.smartcafe.smartcafe.dto.ReportSummary;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.repository.CafeRepository;
import com.smartcafe.smartcafe.tenant.TenantContext;
// One WhatsApp message a day to each cafe owner who gave a number: yesterday's numbers and the renewal reminder.
@Component
public class DailyMessages {
    private static final Logger log=LoggerFactory.getLogger(DailyMessages.class);
    private static final DateTimeFormatter DATE=DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private final CafeRepository cafeRepository;
    private final CafeService cafeService;
    private final ReportService reportService;
    private final CafeClock cafeClock;
    private final UltraMsgProperties ultraMsg;
    private final RestClient client;
    public DailyMessages(CafeRepository cafeRepository,CafeService cafeService,ReportService reportService,CafeClock cafeClock,UltraMsgProperties ultraMsg){
        this.cafeRepository=cafeRepository;
        this.cafeService=cafeService;
        this.reportService=reportService;
        this.cafeClock=cafeClock;
        this.ultraMsg=ultraMsg;
        SimpleClientHttpRequestFactory factory=new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(10));
        factory.setReadTimeout(Duration.ofSeconds(10));
        this.client=RestClient.builder().requestFactory(factory).build();
    }
    @Scheduled(initialDelay=1,fixedDelay=15,timeUnit=TimeUnit.MINUTES)
    public void sendDue(){
        if(!ultraMsg.isOn()){
            return;
        }
        int hour=cafeClock.nowLocal().getHour();
        if(hour<9||hour>20){
            return;
        }
        LocalDate day=cafeClock.businessDate().minusDays(1);
        for(Cafe cafe:cafeRepository.findDueMessages(day)){
            try{
                TenantContext.run(cafe.getId(), ()->send(cafe, day));
            }catch(Exception e){
                // Only the type: the message of an HTTP error can repeat the number or the text.
                log.warn("daily message failed for cafe {} ({})", cafe.getId(), e.getClass().getSimpleName());
            }
        }
    }
    private void send(Cafe cafe,LocalDate day){
        String text=build(cafe, day);
        // The day is taken before sending, so two instances during a deploy can not both send.
        if(cafeRepository.claimMessageDay(cafe.getId(), day)!=1||text.isEmpty()){
            return;
        }
        MultiValueMap<String,String> form=new LinkedMultiValueMap<>();
        form.add("token", ultraMsg.getToken());
        form.add("to", international(cafe.getWhatsapp()));
        form.add("body", text);
        // shortcut: one try a day, add retries when owners report missing messages
        ResponseEntity<String> response=client.post().uri(ultraMsg.getUrl()+"/{instance}/messages/chat", ultraMsg.getInstance())
            .contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form).retrieve().toEntity(String.class);
        if(!response.getStatusCode().is2xxSuccessful()||(response.getBody()!=null&&response.getBody().contains("error"))){
            log.warn("daily message was refused for cafe {}", cafe.getId());
        }
    }
    // Empty when there is nothing to say.
    private String build(Cafe cafe,LocalDate day){
        List<String> parts=new ArrayList<>();
        if(Plans.PRO.equals(cafe.getPlan())){
            ReportSummary report=reportService.summarize(day, day);
            if(report.ordersCount()+report.cancelledCount()>0){
                parts.add(summary(cafe, report));
            }
        }
        long days=cafeService.daysLeft(cafe);
        if(days==7||days==3||days==1){
            parts.add("فاضل "+(days==1?"يوم واحد":days+" أيام")+" على تجديد اشتراك Smart Cafe.");
        }
        return String.join("\n\n", parts);
    }
    private static String summary(Cafe cafe,ReportSummary report){
        List<String> lines=new ArrayList<>();
        lines.add("*ملخص "+arabicFirst(cafe.getNameAr(), cafe.getName())+" يوم "+DATE.format(report.from())+"*");
        lines.add("المبيعات: "+money(report.revenue())+" ج.م من "+report.paidCount()+" طلب");
        if(!report.topItems().isEmpty()){
            ReportSummary.TopItem top=report.topItems().get(0);
            lines.add("أكتر صنف اتطلب: "+arabicFirst(top.nameAr(), top.name())+" ("+top.quantity()+")");
        }
        if(report.cancelledCount()>0){
            lines.add("الملغي: "+report.cancelledCount()+" طلب بقيمة "+money(report.cancelledTotal())+" ج.م");
        }
        if(report.unpaidTotal()>0){
            lines.add("لسه مدفعش: "+money(report.unpaidTotal())+" ج.م");
        }
        if(report.profit()!=null){
            lines.add("المكسب: "+money(report.profit())+" ج.م");
            if(report.uncostedCount()>0){
                lines.add(report.uncostedCount()+" قطعة من غير تكلفة مش محسوبة في المكسب.");
            }
        }
        return String.join("\n", lines);
    }
    private static String arabicFirst(String arabic,String other){
        return arabic!=null&&!arabic.isBlank()?arabic:other;
    }
    private static String money(double value){
        return new DecimalFormat("#,##0.##", DecimalFormatSymbols.getInstance(Locale.US)).format(value);
    }
    // Numbers without a country code are Egyptian.
    static String international(String number){
        String digits=number.replaceAll("[^0-9]", "");
        if(digits.startsWith("00")){
            return "+"+digits.substring(2);
        }
        return (digits.startsWith("0")?"+2":"+")+digits;
    }
}
