package com.smartcafe.smartcafe.service;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.smartcafe.smartcafe.dto.ScannedTableView;
import com.smartcafe.smartcafe.dto.TablePayload;
import com.smartcafe.smartcafe.dto.TableQrCode;
import com.smartcafe.smartcafe.dto.TableView;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
import com.smartcafe.smartcafe.repository.TableSessionRepository;
import lombok.AllArgsConstructor;
@Service 
@AllArgsConstructor 
public class TableServiceImpl implements TableService{
    private static final int NO_TABLE=-1;
    private final CafeTableRepository cafeTableRepository;
    private final TableSessionRepository tableSessionRepository;
    private final CafeService cafeService;
    private final TableCodes tableCodes;
    @Override
    @Transactional(readOnly=true)
    public ScannedTableView getByQrToken(String qrToken) {
       CafeTable t=cafeTableRepository.findByQrToken(qrToken).orElseThrow(()->BusinessException.notFound("Table not found"));
       return new ScannedTableView(t.getId(), t.getNumber(), t.getSeats(), t.getStatus(), cafeService.getCurrentCafe().getSlug());
    }
    @Override
    @Transactional(readOnly=true)
    public List<TableView> getAllTables(){
       return cafeTableRepository.findActive().stream().map(this::toView).toList();
    }
    @Override
    @Transactional(readOnly=true)
    public List<TableQrCode> getQrCodes(){
       return cafeTableRepository.findActive().stream().map(this::toQrCode).toList();
    }
    @Override 
    @Transactional
    public TableView addCafeTable(TablePayload payload){
       // The cafe row lock keeps the plan limit and the unique table numbers true when two requests come together.
       Cafe cafe=cafeService.lockCurrentCafe();
       CafeTable cafeTable=new CafeTable();
       fill(cafeTable, payload, NO_TABLE);
       if(!Plans.PRO.equals(cafe.getPlan())&&cafeTableRepository.countActive()>=Plans.BASIC_MAX_TABLES){
            throw new BusinessException("table limit reached for your plan");
       }
       cafeTable.setStatus("AVAILABLE");
       return toView(cafeTableRepository.save(cafeTable));
    }
    @Override
    @Transactional
    public TableView updateTable(Integer id,TablePayload payload){
       cafeService.lockCurrentCafe();
       CafeTable cafeTable=lockTable(id);
       fill(cafeTable, payload, id);
       return toView(cafeTableRepository.save(cafeTable));
    }
    @Override
    @Transactional
    public void deleteTable(Integer id){
       CafeTable cafeTable=lockTable(id);
       if(tableSessionRepository.existsByCafeTableIdAndStatus(id, "ACTIVE")){
            throw new BusinessException("table has an active session");
       }
       cafeTable.setArchived(true);
       cafeTableRepository.save(cafeTable);
    }
    @Override
    @Transactional
    public TableQrCode rotateQrToken(Integer id){
       CafeTable cafeTable=lockTable(id);
       cafeTable.setQrToken(UUID.randomUUID().toString());
       return toQrCode(cafeTableRepository.save(cafeTable));
    }
    private CafeTable lockTable(Integer id){
       return cafeTableRepository.findLockedById(id).orElseThrow(()->BusinessException.notFound("Table not found"));
    }
    private void fill(CafeTable cafeTable,TablePayload payload,Integer id){
       if(payload.number()==null||payload.number()<1||payload.number()>9999){
            throw new BusinessException("table number must be between 1 and 9999");
       }
       if(payload.seats()==null||payload.seats()<1||payload.seats()>100){
            throw new BusinessException("seats must be between 1 and 100");
       }
       if(cafeTableRepository.existsActiveNumber(payload.number(), id)){
            throw BusinessException.conflict("table number already exists");
       }
       cafeTable.setNumber(payload.number());
       cafeTable.setSeats(payload.seats());
    }
    private TableView toView(CafeTable t){
       return new TableView(t.getId(), t.getNumber(), t.getSeats(), t.getStatus());
    }
    private TableQrCode toQrCode(CafeTable t){
       return new TableQrCode(t.getId(), t.getNumber(), t.getSeats(), t.getQrToken(), tableCodes.of(t.getQrToken()));
    }
}
