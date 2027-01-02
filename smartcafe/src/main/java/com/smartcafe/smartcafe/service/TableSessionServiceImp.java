package com.smartcafe.smartcafe.service;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.config.RateLimit;
import com.smartcafe.smartcafe.config.RateLimiter;
import com.smartcafe.smartcafe.dto.EndedSessionView;
import com.smartcafe.smartcafe.dto.SessionView;
import com.smartcafe.smartcafe.dto.TableCodeView;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.model.ServiceRequest;
import com.smartcafe.smartcafe.model.TableSession;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
import com.smartcafe.smartcafe.repository.OrderRepository;
import com.smartcafe.smartcafe.repository.ServiceRequestRepository;
import com.smartcafe.smartcafe.repository.TableSessionRepository;
import com.smartcafe.smartcafe.tenant.TenantContext;
import lombok.AllArgsConstructor;
@Service 
@AllArgsConstructor 
public class TableSessionServiceImp implements TableSessionService{
    private final TableSessionRepository tableSessionRepository;
    private final CafeTableRepository cafeTableRepository;
    private final OrderRepository orderRepository;
    private final ServiceRequestRepository serviceRequestRepository;
    private final CafeService cafeService;
    private final CafeClock cafeClock;
    private final TableCodes tableCodes;
    private final RateLimiter rateLimiter;
    @Override 
    @Transactional
    public SessionView startSession(String qrToken){
       CafeTable cafeTable= cafeTableRepository.findLockedByQrToken(qrToken).orElseThrow(()->BusinessException.notFound("Table not found"));
       return startOrJoinSession(cafeTable);
    }
    @Override
    @Transactional
    public SessionView startSessionByCode(Integer tableId,String code,String clientAddress){
       if(tableId==null){
        throw new BusinessException("invalid request");
       }
       CafeTable cafeTable=cafeTableRepository.findLockedById(tableId).orElseThrow(()->BusinessException.notFound("Table not found"));
       cafeService.checkAcceptingOrders();
       TableSession session=tableSessionRepository.findByCafeTableIdAndStatusOrderByIdDesc(cafeTable.getId(), "ACTIVE").stream().findFirst().orElse(null);
       if(session==null||session.getAccessToken()==null){
        throw new BusinessException("table is not open");
       }
       // The limits belong to the session, so the next one starts clean.
       String narrowKey=session.getId()+" "+clientAddress;
       rateLimiter.check(RateLimit.TABLE_CODE, narrowKey);
       rateLimiter.check(RateLimit.TABLE_CODE_TOTAL, String.valueOf(session.getId()));
       if(!tableCodes.matches(session.getAccessToken(), code)){
        throw BusinessException.forbidden("wrong table code");
       }
       rateLimiter.reset(RateLimit.TABLE_CODE, narrowKey);
       return startOrJoinSession(cafeTable);
    }
    @Override
    @Transactional
    public SessionView startDemoSession(){
       if(!Cafe.FIRST_ID.equals(TenantContext.get())){
        throw BusinessException.notFound("cafe not found");
       }
       CafeTable first=cafeTableRepository.findActive().stream().findFirst().orElseThrow(()->BusinessException.notFound("Table not found"));
       CafeTable cafeTable=cafeTableRepository.findLockedById(first.getId()).orElseThrow(()->BusinessException.notFound("Table not found"));
       return startOrJoinSession(cafeTable);
    }
    @Override
    @Transactional(readOnly=true)
    public List<TableCodeView> getTableCodes(){
       // Ordered by session id, so the newest session of a table wins.
       Map<Integer,TableCodeView> codes=new LinkedHashMap<>();
       for(TableSession session:tableSessionRepository.findAllActive()){
        if(session.getAccessToken()!=null){
            Integer tableId=session.getCafeTable().getId();
            codes.put(tableId, new TableCodeView(tableId, tableCodes.of(session.getAccessToken())));
        }
       }
       return List.copyOf(codes.values());
    }
    @Override
    @Transactional
    public TableCodeView openTable(Integer tableId){
       CafeTable cafeTable=cafeTableRepository.findLockedById(tableId).orElseThrow(()->BusinessException.notFound("Table not found"));
       SessionView session=startOrJoinSession(cafeTable);
       return new TableCodeView(cafeTable.getId(), tableCodes.of(session.sessionToken()));
    }
    private SessionView startOrJoinSession(CafeTable cafeTable){
       Cafe cafe=cafeService.checkAcceptingOrders();
       TableSession session=tableSessionRepository.findByCafeTableIdAndStatusOrderByIdDesc(cafeTable.getId(), "ACTIVE").stream().findFirst().orElse(null);
       if(session==null){
        session=new TableSession();
        session.setCafeTable(cafeTable);
        session.setCreatedAt(cafeClock.nowUtc());
        session.setStatus("ACTIVE");
        session.setAccessToken(UUID.randomUUID().toString());
        session=tableSessionRepository.save(session);
        cafeTable.setStatus("OCCUPIED");
        cafeTableRepository.save(cafeTable);
       }else if(session.getAccessToken()==null){
        session.setAccessToken(UUID.randomUUID().toString());
        session=tableSessionRepository.save(session);
       }
       return new SessionView(session.getId(), session.getAccessToken(), cafeTable.getId(), cafeTable.getNumber(), cafeService.toInfo(cafe));
    }
    @Override 
    @Transactional
    public EndedSessionView endSession(Integer tableId,boolean force){
        CafeTable cafeTable=cafeTableRepository.findLockedById(tableId).orElseThrow(()->BusinessException.notFound("Table not found"));
        List<TableSession> sessions=tableSessionRepository.findLockedActive(tableId);
        if(sessions.isEmpty()){
            throw BusinessException.notFound("session not found");
        }
        List<Integer> ids=sessions.stream().map(TableSession::getId).toList();
        if(!force&&orderRepository.existsUnpaid(ids)){
            throw new BusinessException("table has unpaid orders");
        }
        sessions.forEach(session->session.setStatus("ENDED"));
        tableSessionRepository.saveAll(sessions);
        List<ServiceRequest> open=serviceRequestRepository.findByTableSessionIdInAndStatus(ids, "OPEN");
        open.forEach(request->request.setStatus("DONE"));
        serviceRequestRepository.saveAll(open);
        cafeTable.setStatus("AVAILABLE");
        cafeTableRepository.save(cafeTable);
        return new EndedSessionView(ids.get(ids.size()-1), cafeTable.getId(), cafeTable.getNumber(), "ENDED");
    }
    @Override 
    public TableSession getSession(String token){
        return find(token, tableSessionRepository::findByAccessToken);
    }
    @Override 
    public TableSession lockActiveSession(String token){
        TableSession session=find(token, tableSessionRepository::findLockedByAccessToken);
        cafeService.checkAcceptingOrders();
        if(!"ACTIVE".equals(session.getStatus())){
            throw new BusinessException("session is not active");
        }
        return session;
    }
    private TableSession find(String token,Function<String,Optional<TableSession>> query){
        Optional<TableSession> session=token==null||token.isBlank()?Optional.empty():query.apply(token);
        return session.orElseThrow(()->BusinessException.forbidden("This table session is not yours"));
    }
}
