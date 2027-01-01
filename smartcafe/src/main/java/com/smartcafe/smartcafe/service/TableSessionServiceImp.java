package com.smartcafe.smartcafe.service;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.model.TableSession;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
import com.smartcafe.smartcafe.repository.TableSessionRepository;
import lombok.AllArgsConstructor;
@Service 
@AllArgsConstructor 
public class TableSessionServiceImp implements TableSessionService{
    private final TableSessionRepository tableSessionRepository;
    private final CafeTableRepository cafeTableRepository;
    @Override 
    public TableSession startSession(String qrToken){
       CafeTable cafeTable= cafeTableRepository.findByQrToken(qrToken).orElseThrow(()->new RuntimeException("Table not found"));
       TableSession tableSession=new TableSession();
       TableSession old=tableSessionRepository.findByCafeTableIdAndStatus(cafeTable.getId(), "ACTIVE").orElse(null);
       if(old!=null){
        if(old.getAccessToken()==null){
            old.setAccessToken(UUID.randomUUID().toString());
            old=tableSessionRepository.save(old);
        }
        old.setSessionToken(old.getAccessToken());
        return old;
       }
        tableSession.setCafeTable(cafeTable);
        tableSession.setCreatedAt(LocalDateTime.now(ZoneOffset.UTC));
        tableSession.setStatus("ACTIVE");
        cafeTable.setStatus("OCCUPIED");
        cafeTableRepository.save(cafeTable);
        TableSession saved=tableSessionRepository.save(tableSession);
        saved.setSessionToken(saved.getAccessToken());
        return saved;
    }
    @Override 
    public  TableSession getActiveSession(Integer tableId){
        return tableSessionRepository.findByCafeTableIdAndStatus(tableId, "ACTIVE").orElseThrow(()->new RuntimeException("session not found"));
    }
    @Override 
    public  TableSession endSession(Integer tableId){
        TableSession endSession= tableSessionRepository.findByCafeTableIdAndStatus(tableId, "ACTIVE").orElseThrow(()->new RuntimeException("session not found"));
        endSession.setStatus("ENDED");
        CafeTable cafeTable=endSession.getCafeTable();
        cafeTable.setStatus("AVAILABLE");
        cafeTableRepository.save(cafeTable);
        return tableSessionRepository.save(endSession);
    }
    @Override 
    public void checkSessionAccess(TableSession session,String token){
        Authentication auth=SecurityContextHolder.getContext().getAuthentication();
        if(auth!=null&&auth.getAuthorities().stream().anyMatch(a->"ROLE_ADMIN".equals(a.getAuthority()))){
            return;
        }
        if(session==null||session.getAccessToken()==null||token==null||!MessageDigest.isEqual(session.getAccessToken().getBytes(StandardCharsets.UTF_8),token.getBytes(StandardCharsets.UTF_8))){
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,"This table session is not yours");
        }
    }
}
