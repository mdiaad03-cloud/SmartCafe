package com.smartcafe.smartcafe.service;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import java.time.Clock;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import com.smartcafe.smartcafe.config.RateLimitProperties;
import com.smartcafe.smartcafe.config.RateLimiter;
import com.smartcafe.smartcafe.dto.EndedSessionView;
import com.smartcafe.smartcafe.dto.SessionView;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.model.TableSession;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
import com.smartcafe.smartcafe.repository.OrderRepository;
import com.smartcafe.smartcafe.repository.ServiceRequestRepository;
import com.smartcafe.smartcafe.repository.TableSessionRepository;
@ExtendWith(MockitoExtension.class)
public class TableSessionServiceImpTest {
    @Mock
    private TableSessionRepository tableSessionRepository;
    @Mock
    private CafeTableRepository cafeTableRepository;
    @Mock
    private OrderRepository orderRepository;
    @Mock
    private ServiceRequestRepository serviceRequestRepository;
    @Mock
    private CafeService cafeService;
    private TableSessionServiceImp tableSessionService;
    private final CafeTable cafeTable=new CafeTable();
    @BeforeEach
    void setup(){
        tableSessionService=new TableSessionServiceImp(tableSessionRepository, cafeTableRepository, orderRepository, serviceRequestRepository, cafeService, new CafeClock(Clock.systemUTC()), new TableCodes("test-secret-012345678901234567890123", new CafeClock(Clock.systemUTC())), new RateLimiter(new RateLimitProperties(), Clock.systemUTC()));
        cafeTable.setId(1);
        cafeTable.setNumber(4);
        cafeTable.setStatus("AVAILABLE");
    }
    private TableSession activeSession(String token){
        TableSession session=new TableSession();
        session.setId(10);
        session.setStatus("ACTIVE");
        session.setAccessToken(token);
        session.setCafeTable(cafeTable);
        return session;
    }
    @Test
    void startSession_createsNewActiveSession_whenNoneExists(){
        when(cafeTableRepository.findLockedByQrToken("qr-1")).thenReturn(Optional.of(cafeTable));
        when(tableSessionRepository.findByCafeTableIdAndStatusOrderByIdDesc(1, "ACTIVE")).thenReturn(List.of());
        when(tableSessionRepository.save(any(TableSession.class))).thenAnswer(inv->inv.getArgument(0));
        SessionView result=tableSessionService.startSession("qr-1");
        ArgumentCaptor<TableSession> saved=ArgumentCaptor.forClass(TableSession.class);
        verify(tableSessionRepository).save(saved.capture());
        assertEquals("ACTIVE", saved.getValue().getStatus());
        assertEquals(cafeTable, saved.getValue().getCafeTable());
        assertEquals("OCCUPIED", cafeTable.getStatus());
        assertEquals(1, result.tableId());
        assertEquals(4, result.tableNumber());
        assertEquals(saved.getValue().getAccessToken(), result.sessionToken());
        verify(cafeTableRepository).save(cafeTable);
    }
    @Test
    void startSession_returnsExistingSession_whenAlreadyActive(){
        when(cafeTableRepository.findLockedByQrToken("qr-1")).thenReturn(Optional.of(cafeTable));
        when(tableSessionRepository.findByCafeTableIdAndStatusOrderByIdDesc(1, "ACTIVE")).thenReturn(List.of(activeSession("token")));
        SessionView result=tableSessionService.startSession("qr-1");
        assertEquals(10, result.id());
        assertEquals("token", result.sessionToken());
        verify(tableSessionRepository, never()).save(any());
    }
    @Test
    void startSession_generatesToken_whenOldActiveSessionHasNone(){
        TableSession existing=activeSession(null);
        when(cafeTableRepository.findLockedByQrToken("qr-1")).thenReturn(Optional.of(cafeTable));
        when(tableSessionRepository.findByCafeTableIdAndStatusOrderByIdDesc(1, "ACTIVE")).thenReturn(List.of(existing));
        when(tableSessionRepository.save(any(TableSession.class))).thenAnswer(inv->inv.getArgument(0));
        SessionView result=tableSessionService.startSession("qr-1");
        assertEquals(10, result.id());
        assertNotNull(result.sessionToken());
        assertEquals(existing.getAccessToken(), result.sessionToken());
        verify(tableSessionRepository).save(existing);
    }
    @Test
    void getSession_throws_whenTokenIsMissingOrUnknown(){
        when(tableSessionRepository.findByAccessToken("unknown")).thenReturn(Optional.empty());
        for(String token:new String[]{null, "", " ", "unknown"}){
            BusinessException ex=assertThrows(BusinessException.class, ()->tableSessionService.getSession(token));
            assertEquals("This table session is not yours", ex.getMessage());
        }
    }
    @Test
    void endSession_throws_whenNotFound(){
        when(cafeTableRepository.findLockedById(1)).thenReturn(Optional.of(cafeTable));
        when(tableSessionRepository.findLockedActive(1)).thenReturn(List.of());
        assertThrows(BusinessException.class, ()->tableSessionService.endSession(1, true));
    }
    @Test
    void endSession_setsEndedAndTableAvailable(){
        cafeTable.setStatus("OCCUPIED");
        TableSession tableSession=activeSession("token");
        when(cafeTableRepository.findLockedById(1)).thenReturn(Optional.of(cafeTable));
        when(tableSessionRepository.findLockedActive(1)).thenReturn(List.of(tableSession));
        EndedSessionView result=tableSessionService.endSession(1, false);
        assertEquals("ENDED", result.status());
        assertEquals("ENDED", tableSession.getStatus());
        assertEquals("AVAILABLE", cafeTable.getStatus());
        verify(cafeTableRepository).save(cafeTable);
        verify(tableSessionRepository).saveAll(List.of(tableSession));
    }
    @Test
    void endSession_keepsTableOccupied_whenOrdersAreUnpaid(){
        cafeTable.setStatus("OCCUPIED");
        TableSession tableSession=activeSession("token");
        when(cafeTableRepository.findLockedById(1)).thenReturn(Optional.of(cafeTable));
        when(tableSessionRepository.findLockedActive(1)).thenReturn(List.of(tableSession));
        when(orderRepository.existsUnpaid(List.of(10))).thenReturn(true);
        BusinessException ex=assertThrows(BusinessException.class, ()->tableSessionService.endSession(1, false));
        assertEquals("table has unpaid orders", ex.getMessage());
        assertEquals("ACTIVE", tableSession.getStatus());
        assertEquals("OCCUPIED", cafeTable.getStatus());
        assertEquals("ENDED", tableSessionService.endSession(1, true).status());
    }
}
