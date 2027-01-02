package com.smartcafe.smartcafe.service;
import java.util.List;
import com.smartcafe.smartcafe.dto.ScannedTableView;
import com.smartcafe.smartcafe.dto.TablePayload;
import com.smartcafe.smartcafe.dto.TableQrCode;
import com.smartcafe.smartcafe.dto.TableView;
public interface TableService {
    ScannedTableView getByQrToken(String qrToken); 
    List<TableView> getAllTables();
    List<TableQrCode> getQrCodes();
    TableView addCafeTable(TablePayload payload);
    TableView updateTable(Integer id,TablePayload payload);
    void deleteTable(Integer id);
    TableQrCode rotateQrToken(Integer id);
}
