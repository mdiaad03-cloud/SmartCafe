package com.smartcafe.smartcafe;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpMethod;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
// Every endpoint of the application against every kind of caller.
// Bodies are empty and ids do not exist, so an allowed call ends in 200, 400 or 404 and changes nothing.
public class RoleMatrixTest extends IntegrationTest {
    private static final String MISSING="999999999";
    private enum Access {
        PUBLIC,      // everyone
        SESSION,     // whoever holds a table session
        ORDER,       // the table session or any staff
        STAFF,       // admin, cashier, barista
        CASH_DESK,   // admin, cashier
        ADMIN,
        ADMIN_PRO,   // admin of a cafe with the PRO plan
        PLATFORM     // super admin
    }
    private static final Map<String,Access> MATRIX=new LinkedHashMap<>();
    private static void all(Access access,String... endpoints){
        for(String endpoint:endpoints){
            assertNull(MATRIX.put(endpoint, access), endpoint);
        }
    }
    static{
        all(Access.PUBLIC, "POST /api/auth/login","POST /api/signup","GET /api/cafe","GET /api/category/getAllCategories","GET /api/item/getAllCategories","GET /api/item/category/{categoryid}","GET /api/item/image/{id}",
            "GET /api/tables","GET /api/tables/{qrToken}","POST /api/session/start/{qrToken}","POST /api/session/start-by-code","POST /api/session/demo","GET /api/bookings/available-tables","POST /api/bookings","PUT /api/bookings/{id}/cancel","PUT /api/bookings/{id}/status");
        all(Access.SESSION, "GET /api/cart","POST /api/cart/items","PUT /api/cart/items/{itemId}","DELETE /api/cart/items/{itemId}","POST /api/orders","POST /api/orders/{orderId}/pay","GET /api/session/bill","POST /api/service-requests");
        all(Access.ORDER, "GET /api/orders/{orderId}");
        all(Access.STAFF, "GET /api/auth/me","PUT /api/auth/profile","POST /api/auth/change-password","GET /api/orders","PUT /api/orders/{orderId}/status","GET /api/service-requests","PUT /api/service-requests/{id}/done");
        all(Access.CASH_DESK, "PUT /api/orders/{orderId}/confirm-payment","PUT /api/session/end/{tableId}","GET /api/bookings","GET /api/session/codes","POST /api/session/open/{tableId}");
        all(Access.ADMIN, "POST /api/category/addCategory","PUT /api/category/updateCategory/{id}","DELETE /api/category/deleteCategory/{id}","POST /api/item/addnewItem","PUT /api/item/updateItem/{id}","PUT /api/item/updateAvailability/{id}","DELETE /api/item/deleteItem/{id}","POST /api/item/uploadImage","GET /api/item/costs",
            "GET /api/tables/qr-codes","POST /api/tables/addTable","PUT /api/tables/{id}","DELETE /api/tables/{id}","POST /api/tables/{id}/rotate-qr","GET /api/cafe/settings","PUT /api/cafe/settings");
        all(Access.ADMIN_PRO, "GET /api/staff","POST /api/staff","PUT /api/staff/{id}","GET /api/reports/summary","GET /api/reports/orders.csv");
        all(Access.PLATFORM, "GET /api/admin/overview","GET /api/admin/cafes","PUT /api/admin/cafes/{id}","GET /api/admin/cafes/{id}/payments","POST /api/admin/cafes/{id}/payments",
            "POST /api/admin/cafes","POST /api/admin/cafes/{id}/owner-access","GET /api/admin/cafes/{id}/activity","POST /api/admin/cafes/{id}/support","GET /api/admin/cafes/{id}/support");
    }
    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping mappings;
    @Test
    void matrix_namesEveryEndpoint(){
        Set<String> real=new TreeSet<>();
        mappings.getHandlerMethods().forEach((info,method)->{
            if(method.getBeanType().getPackageName().startsWith("com.smartcafe")){
                info.getMethodsCondition().getMethods().forEach(m->info.getPatternValues().forEach(path->real.add(m+" "+(path.startsWith("/")?path:"/"+path))));
            }
        });
        assertEquals(new TreeSet<>(MATRIX.keySet()), real);
    }
    private RequestBuilder request(String endpoint,Map<String,String> headers){
        String path=endpoint.substring(endpoint.indexOf(' ')+1).replaceAll("\\{\\w+}", MISSING);
        if(path.endsWith("/uploadImage")){
            MockMultipartHttpServletRequestBuilder upload=multipart(path).file(new MockMultipartFile("file", new byte[0]));
            headers.forEach(upload::header);
            return upload;
        }
        MockHttpServletRequestBuilder request=json(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request(HttpMethod.valueOf(endpoint.substring(0, endpoint.indexOf(' '))), path), "{}")
            .param("status", "CANCELLED").param("method", "CASH").param("quantity", "1").param("available", "true").param("partySize", "2").param("startTime", "18:00").param("endTime", "19:00");
        String day=tomorrow().toString();
        if(path.contains("available-tables")){
            request.param("date", day);
        }else if(path.contains("reports")){
            request.param("from", day).param("to", day);
        }
        headers.forEach(request::header);
        return request;
    }
    private enum Caller {ANONYMOUS,GUEST,BARISTA,CASHIER,ADMIN,BASIC_ADMIN,SUPER_ADMIN}
    // The answer that proves the caller was stopped, or null when it must get through.
    private String expected(Access access,Caller caller,String endpoint){
        boolean staff=caller!=Caller.ANONYMOUS&&caller!=Caller.GUEST;
        boolean admin=caller==Caller.ADMIN||caller==Caller.BASIC_ADMIN||caller==Caller.SUPER_ADMIN;
        String stopped=staff?"403 not allowed":"401 not signed in";
        String noSession="403 This table session is not yours";
        return switch(access){
            case PUBLIC->null;
            case SESSION->caller==Caller.GUEST?null:noSession;
            case ORDER->caller==Caller.ANONYMOUS?noSession:null;
            // The status parameter of this test is CANCELLED, which a barista may not use.
            case STAFF->!staff||(caller==Caller.BARISTA&&endpoint.endsWith("/status"))?stopped:null;
            case CASH_DESK->admin||caller==Caller.CASHIER?null:stopped;
            case ADMIN->admin?null:stopped;
            case ADMIN_PRO->caller==Caller.BASIC_ADMIN?"403 upgrade your plan":admin?null:stopped;
            case PLATFORM->caller==Caller.SUPER_ADMIN?null:stopped;
        };
    }
    private String answer(RequestBuilder request) throws Exception{
        MockHttpServletResponse response=mockMvc.perform(request).andReturn().getResponse();
        String body=response.getContentAsString();
        return response.getStatus()+" "+(response.getStatus()>=400?(String)read(body, "$.error"):"");
    }
    @Test
    void everyEndpoint_forEveryCaller() throws Exception{
        TestCafe cafe=newCafe();
        TestCafe basic=newCafe();
        changeCafe(basic.id(), c->c.setPlan("BASIC"));
        Map<Caller,Map<String,String>> callers=new LinkedHashMap<>();
        callers.put(Caller.ANONYMOUS, Map.of("X-Cafe", cafe.slug()));
        callers.put(Caller.GUEST, Map.of(SESSION, sitAt(cafe, 1).token()));
        callers.put(Caller.BARISTA, Map.of("Authorization", "Bearer "+newStaff(cafe, "BARISTA")));
        callers.put(Caller.CASHIER, Map.of("Authorization", "Bearer "+newStaff(cafe, "CASHIER")));
        callers.put(Caller.ADMIN, Map.of("Authorization", "Bearer "+cafe.token()));
        callers.put(Caller.BASIC_ADMIN, Map.of("Authorization", "Bearer "+basic.token()));
        callers.put(Caller.SUPER_ADMIN, Map.of("Authorization", "Bearer "+superAdmin()));
        List<String> wrong=new java.util.ArrayList<>();
        for(Map.Entry<String,Access> endpoint:MATRIX.entrySet()){
            for(Map.Entry<Caller,Map<String,String>> caller:callers.entrySet()){
                String answer=answer(request(endpoint.getKey(), caller.getValue()));
                String expected=expected(endpoint.getValue(), caller.getKey(), endpoint.getKey());
                boolean passed=!List.of("401 not signed in","403 not allowed","403 upgrade your plan","403 This table session is not yours").contains(answer)&&!answer.startsWith("5");
                if(expected==null?!passed:!expected.equals(answer)){
                    wrong.add(endpoint.getKey()+" as "+caller.getKey()+": "+answer+", expected "+expected);
                }
            }
        }
        assertTrue(wrong.isEmpty(), ()->String.join("\n", wrong));
    }
    @Test
    void pastDays_areNotForBaristas() throws Exception{
        TestCafe cafe=newCafe();
        String yesterday=LocalDate.now(com.smartcafe.smartcafe.service.CafeClock.ZONE).minusDays(3).toString();
        fails(403, "not allowed", as(newStaff(cafe, "BARISTA"), get("/api/orders").param("date", yesterday)));
        ok(as(newStaff(cafe, "CASHIER"), get("/api/orders").param("date", yesterday)));
        ok(as(cafe.token(), get("/api/orders").param("date", yesterday)));
        fails(400, "invalid request", as(cafe.token(), get("/api/orders").param("date", "yesterday")));
    }
    @Test
    void unknownPathsAndMethods_areClosed() throws Exception{
        TestCafe cafe=newCafe();
        for(MockHttpServletRequestBuilder request:List.of(get("/api/unknown"), get("/actuator/health"), get("/h2-console"), delete("/api/orders"), patch("/api/cafe"), get("/api/session/active/1"), post("/api/bookings/create/1"), get("/api/orders/1/items"))){
            fails(401, "not signed in", request);
        }
        for(MockHttpServletRequestBuilder request:List.of(get("/api/unknown"), get("/actuator/health"), delete("/api/orders"), patch("/api/cafe"))){
            fails(403, "not allowed", as(cafe.token(), request));
        }
    }
}
