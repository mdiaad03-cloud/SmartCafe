package com.smartcafe.smartcafe.controller;
import java.util.List;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.smartcafe.smartcafe.dto.ScannedTableView;
import com.smartcafe.smartcafe.dto.TablePayload;
import com.smartcafe.smartcafe.dto.TableQrCode;
import com.smartcafe.smartcafe.dto.TableView;
import com.smartcafe.smartcafe.service.TableService;
import lombok.AllArgsConstructor;
@AllArgsConstructor 
@RestController 
@RequestMapping ("/api/tables")
public class TableController {
    private final TableService tableService;
    @GetMapping
    public List<TableView> getAllTables(){
        return tableService.getAllTables();
    }
    @GetMapping ("/qr-codes")
    public List<TableQrCode> getQrCodes(){
        return tableService.getQrCodes();
    }
    @GetMapping ("/{qrToken}")
    public ScannedTableView getByQrToken(@PathVariable  String qrToken){
        return tableService.getByQrToken(qrToken);
    }
    @PostMapping ("/addTable")
    public TableView addCafeTable(@RequestBody TablePayload payload){
        return tableService.addCafeTable(payload);
    }
    @PutMapping ("/{id}")
    public TableView updateTable(@PathVariable Integer id,@RequestBody TablePayload payload){
        return tableService.updateTable(id,payload);
    }
    @DeleteMapping ("/{id}")
    public void deleteTable(@PathVariable Integer id){
        tableService.deleteTable(id);
    }
    @PostMapping ("/{id}/rotate-qr")
    public TableQrCode rotateQrToken(@PathVariable Integer id){
        return tableService.rotateQrToken(id);
    }
}
