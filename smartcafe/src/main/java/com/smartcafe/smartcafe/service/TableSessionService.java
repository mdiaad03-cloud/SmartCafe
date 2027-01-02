package com.smartcafe.smartcafe.service;

import com.smartcafe.smartcafe.dto.EndedSessionView;
import com.smartcafe.smartcafe.dto.SessionView;
import com.smartcafe.smartcafe.dto.TableCodeView;
import com.smartcafe.smartcafe.model.TableSession;
import java.util.List;

public interface TableSessionService {
    SessionView startSession(String qrToken);
    SessionView startSessionByCode(Integer tableId,String code,String clientAddress);
    SessionView startDemoSession();
    // The codes of the open tables, for the staff at the cash desk.
    List<TableCodeView> getTableCodes();
    // Starts or joins the session of the table and returns only its code.
    TableCodeView openTable(Integer tableId);
    EndedSessionView endSession(Integer tableId,boolean force);
    // The session of this token, also after it ended: guests can still read their orders.
    TableSession getSession(String token);
    // For guest writes: the session must be active and the cafe must accept orders. Locks the session row.
    TableSession lockActiveSession(String token);
}
