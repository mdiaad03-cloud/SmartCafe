package com.smartcafe.smartcafe.service;
import java.util.List;
import com.smartcafe.smartcafe.model.CafeTable;
public interface TableService {
    CafeTable getByQrToken(String qrToken); 
    CafeTable addCafeTable(CafeTable cafeTable);
    List<CafeTable> getAllTables();
}
