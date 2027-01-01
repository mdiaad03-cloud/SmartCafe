package com.smartcafe.smartcafe;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import com.jayway.jsonpath.JsonPath;
import com.smartcafe.smartcafe.model.AppUsers;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.model.Role;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
import com.smartcafe.smartcafe.repository.CartItemRepository;
import com.smartcafe.smartcafe.repository.CategoryRepository;
import com.smartcafe.smartcafe.repository.MenuImageRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
import com.smartcafe.smartcafe.service.JwtService;
import jakarta.servlet.Filter;
@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(properties={
    "spring.datasource.url=jdbc:h2:mem:menumanagementtestdb;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "server.tomcat.max-swallow-size=20MB"
})
public class MenuManagementIntegrationTest {
    private static final byte[] JPEG=image(new byte[]{(byte)0xFF,(byte)0xD8,(byte)0xFF,(byte)0xE0},200);
    private static final byte[] PNG=image(new byte[]{(byte)0x89,'P','N','G','\r','\n',0x1A,'\n'},200);
    private static final byte[] WEBP=image("RIFF\1\2\3\4WEBP".getBytes(StandardCharsets.ISO_8859_1),200);
    @Autowired
    private WebApplicationContext webApplicationContext;
    @Autowired
    private Filter springSecurityFilterChain;
    @Autowired
    private JwtService jwtService;
    @Autowired
    private CategoryRepository categoryRepository;
    @Autowired
    private MenuItemRepository menuItemRepository;
    @Autowired
    private MenuImageRepository menuImageRepository;
    @Autowired
    private CafeTableRepository cafeTableRepository;
    @Autowired
    private CartItemRepository cartItemRepository;
    @Value("${local.server.port}")
    private int port;
    private MockMvc mockMvc;
    private String categoryName;
    private Integer categoryId;
    private static byte[] image(byte[] head,int size){
        return Arrays.copyOf(head, size);
    }
    @BeforeEach
    void setup() throws Exception{
        mockMvc=MockMvcBuilders.webAppContextSetup(webApplicationContext).addFilters(springSecurityFilterChain).build();
        categoryName="Hot "+UUID.randomUUID();
        categoryId=JsonPath.read(addCategory(categoryName, "مشروبات ساخنة"), "$.id");
    }
    private String jwt(Role role){
        AppUsers user=new AppUsers();
        user.setEmail("staff@smartcafe.test");
        user.setRole(role);
        return "Bearer "+jwtService.generateToken(user);
    }
    private MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request,String body){
        return request.contentType(MediaType.APPLICATION_JSON).content(body);
    }
    private MockHttpServletRequestBuilder admin(MockHttpServletRequestBuilder request){
        return request.header("Authorization", jwt(Role.ADMIN));
    }
    private String ok(RequestBuilder request) throws Exception{
        return mockMvc.perform(request).andExpect(status().isOk()).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
    }
    private void fails(RequestBuilder request,int status,String error) throws Exception{
        mockMvc.perform(request).andExpect(status().is(status)).andExpect(jsonPath("$.error").value(error));
    }
    private String categoryJson(String name,String nameAr){
        return "{\"name\":\""+name+"\",\"nameAr\":\""+nameAr+"\"}";
    }
    private String addCategory(String name,String nameAr) throws Exception{
        return ok(admin(json(post("/api/category/addCategory"), categoryJson(name, nameAr))));
    }
    private String itemJson(String name,String price,String image,Object category){
        return "{\"id\":1,\"name\":\""+name+"\",\"nameAr\":\" لاتيه \",\"price\":"+price+",\"image\":"+(image==null?"null":"\""+image+"\"")+",\"available\":true,\"category\":{\"id\":"+category+"}}";
    }
    private Integer addItem(String name,String image) throws Exception{
        return JsonPath.read(ok(admin(json(post("/api/item/addnewItem"), itemJson(name, "45.5", image, categoryId)))), "$.id");
    }
    private String upload(byte[] data) throws Exception{
        return JsonPath.read(ok(multipart("/api/item/uploadImage").file(new MockMultipartFile("file", "x.txt", "text/plain", data)).header("Authorization", jwt(Role.ADMIN))), "$.url");
    }
    private void uploadFails(byte[] data,String error) throws Exception{
        long count=menuImageRepository.count();
        fails(multipart("/api/item/uploadImage").file(new MockMultipartFile("file", "x.png", "image/png", data)).header("Authorization", jwt(Role.ADMIN)), 400, error);
        assertEquals(count, menuImageRepository.count());
    }
    @Test
    void writes_needAdmin() throws Exception{
        Integer itemId=addItem("Latte", null);
        Integer emptyId=JsonPath.read(addCategory("Empty "+UUID.randomUUID(), ""), "$.id");
        List<Supplier<MockHttpServletRequestBuilder>> requests=List.of(
            ()->json(post("/api/category/addCategory"), categoryJson("New "+UUID.randomUUID(), "")),
            ()->json(put("/api/category/updateCategory/"+categoryId), categoryJson(categoryName+"!", "")),
            ()->delete("/api/category/deleteCategory/"+emptyId),
            ()->json(post("/api/item/addnewItem"), itemJson("Tea", "20", null, categoryId)),
            ()->json(put("/api/item/updateItem/"+itemId), itemJson("Latte 2", "50", null, categoryId)),
            ()->put("/api/item/updateAvailability/"+itemId).param("available", "false"),
            ()->delete("/api/item/deleteItem/"+itemId));
        String user=jwt(Role.USER);
        for(Supplier<MockHttpServletRequestBuilder> request:requests){
            mockMvc.perform(request.get()).andExpect(status().isUnauthorized());
            mockMvc.perform(request.get().header("Authorization", user)).andExpect(status().isForbidden());
        }
        MockMultipartFile file=new MockMultipartFile("file", PNG);
        long images=menuImageRepository.count();
        mockMvc.perform(multipart("/api/item/uploadImage").file(file)).andExpect(status().isUnauthorized());
        mockMvc.perform(multipart("/api/item/uploadImage").file(file).header("Authorization", user)).andExpect(status().isForbidden());
        assertEquals(images, menuImageRepository.count());
        assertEquals("Latte", menuItemRepository.findById(itemId).orElseThrow().getName());
        for(Supplier<MockHttpServletRequestBuilder> request:requests){
            mockMvc.perform(admin(request.get())).andExpect(status().isOk());
        }
    }
    @Test
    void publicLists_keepArabic_andHideInternals() throws Exception{
        Integer itemId=addItem("Latte", "latte.jpg");
        String categories=ok(get("/api/category/getAllCategories"));
        assertEquals(List.of("مشروبات ساخنة"), JsonPath.read(categories, "$[?(@.id=="+categoryId+")].nameAr"));
        assertFalse(categories.contains("archived"));
        String items=ok(get("/api/item/getAllCategories"));
        assertEquals(List.of("لاتيه"), JsonPath.read(items, "$[?(@.id=="+itemId+")].nameAr"));
        assertFalse(items.contains("archived"));
        mockMvc.perform(get("/api/item/category/"+categoryId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].image").value("latte.jpg"))
            .andExpect(jsonPath("$[0].category.nameAr").value("مشروبات ساخنة"));
    }
    @Test
    void create_ignoresClientId_andArchivedFlag() throws Exception{
        Integer first=addItem("Latte", null);
        String second=ok(admin(json(post("/api/item/addnewItem"), itemJson("Tea", "20", null, categoryId).replace("\"id\":1,", "\"id\":"+first+",\"archived\":true,"))));
        assertNotEquals(first, JsonPath.<Integer>read(second, "$.id"));
        assertEquals("Latte", menuItemRepository.findById(first).orElseThrow().getName());
        mockMvc.perform(get("/api/item/category/"+categoryId)).andExpect(jsonPath("$", hasSize(2)));
        String name="Cold "+UUID.randomUUID();
        String category=ok(admin(json(post("/api/category/addCategory"), "{\"id\":"+categoryId+",\"name\":\"  "+name+" \"}")));
        assertNotEquals(categoryId, JsonPath.<Integer>read(category, "$.id"));
        assertEquals(name, JsonPath.read(category, "$.name"));
        assertEquals("", JsonPath.read(category, "$.nameAr"));
        assertEquals(categoryName, categoryRepository.findById(categoryId).orElseThrow().getName());
    }
    @Test
    void item_validation() throws Exception{
        Integer itemId=addItem("Latte", null);
        String tooLong="x".repeat(81);
        for(Supplier<MockHttpServletRequestBuilder> request:List.<Supplier<MockHttpServletRequestBuilder>>of(()->admin(post("/api/item/addnewItem")), ()->admin(put("/api/item/updateItem/"+itemId)))){
            fails(json(request.get(), itemJson("  ", "10", null, categoryId)), 400, "name is required");
            fails(json(request.get(), "{}"), 400, "name is required");
            fails(json(request.get(), itemJson(tooLong, "10", null, categoryId)), 400, "name must be at most 80 characters");
            fails(json(request.get(), itemJson("Latte", "10", null, categoryId).replace("لاتيه", "ل".repeat(81))), 400, "name must be at most 80 characters");
            for(String price:List.of("0", "-1", "100000.01", "\"NaN\"", "1e999", "null")){
                fails(json(request.get(), itemJson("Latte", price, null, categoryId)), 400, "price must be between 0 and 100000");
            }
            fails(json(request.get(), itemJson("Latte", "10", null, 999999)), 404, "category not found");
            fails(json(request.get(), itemJson("Latte", "10", null, "null")), 404, "category not found");
            for(String image:List.of("javascript:alert(1)", "data:image/png;base64,AA", "../secret.png", "/etc/passwd", "//evil.test/a.png", "ftp://a.test/b.png", "https://", "/api/item/image/../x", "https://a.test/"+"x".repeat(255))){
                fails(json(request.get(), itemJson("Latte", "10", image, categoryId)), 400, "invalid image");
            }
        }
        MenuItem untouched=menuItemRepository.findById(itemId).orElseThrow();
        assertEquals("Latte", untouched.getName());
        assertEquals(45.5, untouched.getPrice());
        for(String image:List.of("https://cdn.test/a.png?w=400", "HTTP://cdn.test/a.png", "latte.jpg")){
            addItem("Latte", image);
        }
        ok(admin(json(post("/api/item/addnewItem"), itemJson("x".repeat(80), "100000", " ", categoryId))));
    }
    @Test
    void missingOrArchivedRows_areNotFound() throws Exception{
        Integer itemId=addItem("Latte", null);
        ok(admin(delete("/api/item/deleteItem/"+itemId)));
        for(Integer id:List.of(itemId, 999999)){
            fails(admin(json(put("/api/item/updateItem/"+id), itemJson("Latte", "10", null, categoryId))), 404, "menu item not found");
            fails(admin(put("/api/item/updateAvailability/"+id).param("available", "true")), 404, "menu item not found");
            fails(admin(delete("/api/item/deleteItem/"+id)), 404, "menu item not found");
        }
        ok(admin(delete("/api/category/deleteCategory/"+categoryId)));
        for(Integer id:List.of(categoryId, 999999)){
            fails(admin(json(put("/api/category/updateCategory/"+id), categoryJson("Any "+UUID.randomUUID(), ""))), 404, "category not found");
            fails(admin(delete("/api/category/deleteCategory/"+id)), 404, "category not found");
        }
        fails(admin(json(post("/api/item/addnewItem"), itemJson("Tea", "10", null, categoryId))), 404, "category not found");
    }
    @Test
    void category_duplicatesAndDeleteRule() throws Exception{
        fails(admin(json(post("/api/category/addCategory"), categoryJson(" "+categoryName.toUpperCase()+" ", ""))), 400, "category already exists");
        fails(admin(json(post("/api/category/addCategory"), categoryJson(" ", ""))), 400, "name is required");
        fails(admin(json(post("/api/category/addCategory"), categoryJson("Ok", "ل".repeat(81)))), 400, "name must be at most 80 characters");
        Integer otherId=JsonPath.read(addCategory("Other "+UUID.randomUUID(), ""), "$.id");
        fails(admin(json(put("/api/category/updateCategory/"+otherId), categoryJson(categoryName, ""))), 400, "category already exists");
        mockMvc.perform(admin(json(put("/api/category/updateCategory/"+categoryId), categoryJson(categoryName.toUpperCase(), "قهوة"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.nameAr").value("قهوة"));
        Integer itemId=addItem("Latte", null);
        fails(admin(delete("/api/category/deleteCategory/"+categoryId)), 400, "category has items, move or delete them first");
        ok(admin(json(put("/api/item/updateItem/"+itemId), itemJson("Latte", "45.5", null, otherId))));
        ok(admin(delete("/api/category/deleteCategory/"+categoryId)));
        List<Integer> ids=JsonPath.read(ok(get("/api/category/getAllCategories")), "$[*].id");
        assertFalse(ids.contains(categoryId));
        assertTrue(categoryRepository.existsById(categoryId));
        addCategory(categoryName, "");
    }
    @Test
    void lists_stayOrderedById_afterUpdate() throws Exception{
        Integer first=addItem("A", null);
        Integer second=addItem("B", null);
        Integer third=addItem("C", null);
        ok(admin(json(put("/api/item/updateItem/"+first), itemJson("Z", "10", null, categoryId))));
        mockMvc.perform(admin(put("/api/item/updateAvailability/"+second).param("available", "false")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.available").value(false));
        assertEquals(List.of(first, second, third), JsonPath.read(ok(get("/api/item/category/"+categoryId)), "$[*].id"));
        addCategory("Later "+UUID.randomUUID(), "");
        ok(admin(json(put("/api/category/updateCategory/"+categoryId), categoryJson(categoryName, "قهوة"))));
        for(String path:List.of("/api/item/getAllCategories", "/api/category/getAllCategories")){
            List<Integer> ids=JsonPath.read(ok(get(path)), "$[*].id");
            assertEquals(ids.stream().sorted().toList(), ids);
        }
    }
    @Test
    void archivedItem_staysInOldOrders_butCanNotBeAdded() throws Exception{
        CafeTable table=new CafeTable();
        table.setNumber(3);
        table.setSeats(4);
        table.setStatus("AVAILABLE");
        table=cafeTableRepository.save(table);
        String session=ok(post("/api/session/start/"+table.getQrToken()));
        Integer sessionId=JsonPath.read(session, "$.id");
        String token=JsonPath.read(session, "$.sessionToken");
        String url=upload(PNG);
        Integer itemId=addItem("Old Latte", url);
        String add="/api/cart/add/"+sessionId+"/"+itemId;
        ok(post(add).header("X-Session-Token", token).param("quantity", "1").param("addedBy", "Ahmed").param("note", "بدون سكر"));
        Integer orderId=JsonPath.read(ok(post("/api/orders/create/"+table.getId()).header("X-Session-Token", token)), "$.id");
        ok(admin(delete("/api/item/deleteItem/"+itemId)));
        MenuItem archived=menuItemRepository.findById(itemId).orElseThrow();
        assertTrue(archived.getArchived());
        assertFalse(archived.isAvailable());
        List<Integer> ids=JsonPath.read(ok(get("/api/item/getAllCategories")), "$[*].id");
        assertFalse(ids.contains(itemId));
        mockMvc.perform(get("/api/item/category/"+categoryId)).andExpect(jsonPath("$", hasSize(0)));
        String items=ok(get("/api/orders/"+orderId+"/items").header("X-Session-Token", token));
        assertEquals("Old Latte", JsonPath.read(items, "$[0].menuItem.name"));
        assertEquals("لاتيه", JsonPath.read(items, "$[0].menuItem.nameAr"));
        assertEquals("بدون سكر", JsonPath.read(items, "$[0].note"));
        mockMvc.perform(get(url)).andExpect(status().isOk());
        fails(post(add).header("X-Session-Token", token).param("quantity", "1").param("addedBy", "Ahmed"), 404, "menu item not found");
        assertTrue(cartItemRepository.findByTableSessionId(sessionId).isEmpty());
    }
    @Test
    void uploadedImage_isServedByItsRealType() throws Exception{
        for(byte[] data:List.of(JPEG, PNG, WEBP, image(JPEG, 500000))){
            String type=data==PNG?"image/png":data==WEBP?"image/webp":"image/jpeg";
            String url=upload(data);
            assertTrue(url.matches("/api/item/image/[0-9a-f-]{36}"), url);
            mockMvc.perform(get(url))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", type))
                .andExpect(header().stringValues("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Cache-Control", allOf(containsString("public"), containsString("max-age=31536000"), containsString("immutable"))))
                .andExpect(content().bytes(data));
        }
        fails(get("/api/item/image/"+UUID.randomUUID()), 404, "image not found");
    }
    @Test
    void upload_rejectsBigAndFakeFiles() throws Exception{
        uploadFails(image(PNG, 500001), "image must be at most 500 KB");
        uploadFails("<svg onload=alert(1)>".getBytes(StandardCharsets.UTF_8), "image must be JPEG, PNG or WebP");
        uploadFails("RIFF1234WAVE".getBytes(StandardCharsets.UTF_8), "image must be JPEG, PNG or WebP");
        uploadFails(new byte[0], "image must be JPEG, PNG or WebP");
    }
    @Test
    void upload_overServerLimit_isCleanBadRequest() throws Exception{
        for(int size:new int[]{1500000, 6000000}){
            ByteArrayOutputStream body=new ByteArrayOutputStream();
            body.write("--b\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.png\"\r\nContent-Type: image/png\r\n\r\n".getBytes(StandardCharsets.UTF_8));
            body.write(image(PNG, size));
            body.write("\r\n--b--\r\n".getBytes(StandardCharsets.UTF_8));
            HttpResponse<String> response=HttpClient.newHttpClient().send(HttpRequest.newBuilder(URI.create("http://localhost:"+port+"/api/item/uploadImage"))
                .header("Authorization", jwt(Role.ADMIN))
                .header("Content-Type", "multipart/form-data; boundary=b")
                .POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray())).build(), HttpResponse.BodyHandlers.ofString());
            assertEquals(400, response.statusCode());
            assertEquals("image must be at most 500 KB", JsonPath.read(response.body(), "$.error"));
        }
    }
    @Test
    void replacedImage_isRemoved_unlessShared() throws Exception{
        String url=upload(PNG);
        Integer first=addItem("Latte", url);
        Integer second=addItem("Mocha", url);
        ok(admin(json(put("/api/item/updateItem/"+first), itemJson("Latte", "50", url, categoryId))));
        mockMvc.perform(get(url)).andExpect(status().isOk());
        String next=upload(JPEG);
        ok(admin(json(put("/api/item/updateItem/"+first), itemJson("Latte", "50", next, categoryId))));
        mockMvc.perform(get(url)).andExpect(status().isOk());
        ok(admin(json(put("/api/item/updateItem/"+second), itemJson("Mocha", "50", next, categoryId))));
        mockMvc.perform(get(url)).andExpect(status().isNotFound());
        ok(admin(json(put("/api/item/updateItem/"+second), itemJson("Mocha", "50", "latte.jpg", categoryId))));
        mockMvc.perform(get(next)).andExpect(status().isOk());
        ok(admin(json(put("/api/item/updateItem/"+first), itemJson("Latte", "50", null, categoryId))));
        mockMvc.perform(get(next)).andExpect(status().isNotFound());
    }
}
