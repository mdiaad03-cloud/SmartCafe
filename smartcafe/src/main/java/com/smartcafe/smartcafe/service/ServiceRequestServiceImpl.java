package com.smartcafe.smartcafe.service;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.dto.ServiceRequestView;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.model.ServiceRequest;
import com.smartcafe.smartcafe.model.TableSession;
import com.smartcafe.smartcafe.repository.ServiceRequestRepository;
import lombok.AllArgsConstructor;
@Service
@AllArgsConstructor
public class ServiceRequestServiceImpl implements ServiceRequestService {
    private final ServiceRequestRepository serviceRequestRepository;
    private final TableSessionService tableSessionService;
    private final CafeClock cafeClock;
    @Override
    @Transactional
    public ServiceRequestView addRequest(String type,String sessionToken){
        TableSession session=tableSessionService.lockActiveSession(sessionToken);
        if(!"WAITER".equals(type)&&!"BILL".equals(type)){
            throw new BusinessException("invalid request type");
        }
        return toView(serviceRequestRepository.findFirstByTableSessionIdAndTypeAndStatusOrderById(session.getId(), type, "OPEN").orElseGet(()->{
            ServiceRequest request=new ServiceRequest();
            request.setType(type);
            request.setStatus("OPEN");
            request.setCreatedAt(cafeClock.nowUtc());
            request.setTableSession(session);
            return serviceRequestRepository.save(request);
        }));
    }
    @Override
    @Transactional(readOnly=true)
    public List<ServiceRequestView> getOpenRequests(){
        return serviceRequestRepository.findOpen().stream().map(this::toView).toList();
    }
    @Override
    @Transactional
    public ServiceRequestView finishRequest(Integer id){
        ServiceRequest request=serviceRequestRepository.findById(id).orElseThrow(()->BusinessException.notFound("service request not found"));
        request.setStatus("DONE");
        return toView(serviceRequestRepository.save(request));
    }
    private ServiceRequestView toView(ServiceRequest request){
        CafeTable table=request.getTableSession()!=null?request.getTableSession().getCafeTable():null;
        return new ServiceRequestView(request.getId(), request.getType(), table!=null?table.getNumber():null, request.getCreatedAt());
    }
}
