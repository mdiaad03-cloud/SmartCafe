package com.smartcafe.smartcafe.service;

import com.smartcafe.smartcafe.model.TableSession;

public interface TableSessionService {
    TableSession startSession(String qrToken);
    TableSession getActiveSession(Integer tableId);
    TableSession endSession(Integer tableId);
    void checkSessionAccess(TableSession session,String token);
}
