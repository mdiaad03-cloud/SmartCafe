package com.smartcafe.smartcafe.controller;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.*;
import com.smartcafe.smartcafe.config.ClientAddress;
import com.smartcafe.smartcafe.config.RateLimit;
import com.smartcafe.smartcafe.config.RateLimited;
import com.smartcafe.smartcafe.dto.BillView;
import com.smartcafe.smartcafe.dto.EndedSessionView;
import com.smartcafe.smartcafe.dto.SessionView;
import com.smartcafe.smartcafe.dto.StartTableCodePayload;
import com.smartcafe.smartcafe.dto.TableCodeView;
import com.smartcafe.smartcafe.service.OrderService;
import com.smartcafe.smartcafe.service.TableSessionService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import lombok.AllArgsConstructor;
@RestController 
@RequestMapping ("/api/session")
@AllArgsConstructor 
public class TableSessionController {
    private final  TableSessionService tableSessionService;
    private final OrderService orderService;
    private final ClientAddress clientAddress;
    @RateLimited(RateLimit.SESSION)
    @PostMapping("start/{qrToken}")
    public SessionView addSession(@PathVariable  String qrToken){
        return tableSessionService.startSession(qrToken);
    }
    @RateLimited(RateLimit.SESSION)
    @PostMapping("start-by-code")
    public SessionView startByCode(@RequestBody(required=false) StartTableCodePayload payload,HttpServletRequest request){
        return tableSessionService.startSessionByCode(payload!=null?payload.tableId():null, payload!=null?payload.code():null, clientAddress.of(request));
    }
    @RateLimited(RateLimit.SESSION)
    @PostMapping("demo")
    public SessionView startDemo(){
        return tableSessionService.startDemoSession();
    }
    @GetMapping("codes")
    public List<TableCodeView> getTableCodes(){
        return tableSessionService.getTableCodes();
    }
    @PostMapping("open/{tableId}")
    public TableCodeView openTable(@PathVariable Integer tableId){
        return tableSessionService.openTable(tableId);
    }
    @PutMapping ("end/{tableId}")
    public EndedSessionView endSession(@PathVariable Integer tableId,@RequestParam(defaultValue="false") boolean force){
        return tableSessionService.endSession(tableId,force);
    }
    @GetMapping("bill")
    public BillView getBill(@RequestHeader(value="X-Session-Token",required=false) String sessionToken){
        return orderService.getBill(sessionToken);
    }
}
