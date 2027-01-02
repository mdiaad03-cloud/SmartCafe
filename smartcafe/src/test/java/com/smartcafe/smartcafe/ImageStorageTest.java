package com.smartcafe.smartcafe;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;
public class ImageStorageTest extends IntegrationTest {
    private static final byte[] PNG={(byte)0x89,'P','N','G','\r','\n',0x1A,'\n'};
    private static final int MAX=300;
    @Autowired
    private JdbcTemplate jdbcTemplate;
    private TestCafe cafe;
    private Integer categoryId;
    @BeforeEach
    void setup() throws Exception{
        cafe=newCafe();
        categoryId=addCategory(cafe);
    }
    private MockMultipartHttpServletRequestBuilder uploadTo(TestCafe target){
        return as(target.token(), multipart("/api/item/uploadImage").file(new MockMultipartFile("file", PNG)));
    }
    private String upload(TestCafe target) throws Exception{
        return read(ok(uploadTo(target)), "$.url");
    }
    private static LocalDateTime hoursAgo(int hours){
        return LocalDateTime.now(ZoneOffset.UTC).minusHours(hours);
    }
    private void setAge(String url,LocalDateTime createdAt){
        assertEquals(1, jdbcTemplate.update("update menu_image set created_at=? where id=?", createdAt, url.substring(url.lastIndexOf('/')+1)));
    }
    private void fill(TestCafe target,int count,LocalDateTime createdAt){
        List<Object[]> rows=new ArrayList<>();
        for(int i=0;i<count;i++){
            rows.add(new Object[]{uuid(), target.id(), "image/png", PNG, createdAt});
        }
        jdbcTemplate.batchUpdate("insert into menu_image (id,cafe_id,content_type,data,created_at) values (?,?,?,?,?)", rows);
    }
    private int count(TestCafe target){
        return jdbcTemplate.queryForObject("select count(*) from menu_image where cafe_id=?", Integer.class, target.id());
    }
    private Integer itemWith(String image) throws Exception{
        return read(ok(as(cafe.token(), json(post("/api/item/addnewItem"), itemJson(unique("Item "), 10, categoryId, null).replace("\"image\":null", "\"image\":\""+image+"\"")))), "$.id");
    }
    @Test
    void cap_isPerCafe() throws Exception{
        TestCafe other=newCafe();
        fill(cafe, MAX-1, hoursAgo(1));
        upload(cafe);
        assertEquals(MAX, count(cafe));
        fails(400, "image storage is full", uploadTo(cafe));
        assertEquals(MAX, count(cafe));
        upload(other);
        assertEquals(1, count(other));
        // Old photos without a date fill the storage too, and stay.
        jdbcTemplate.update("update menu_image set created_at=null where cafe_id=?", cafe.id());
        fails(400, "image storage is full", uploadTo(cafe));
        assertEquals(MAX, count(cafe));
        // A full storage frees itself when the uploads were forgotten.
        jdbcTemplate.update("update menu_image set created_at=? where cafe_id=?", hoursAgo(25), cafe.id());
        upload(cafe);
        assertEquals(1, count(cafe));
    }
    @Test
    void cleanUp_removesOnlyForgottenUploadsOfThisCafe() throws Exception{
        TestCafe other=newCafe();
        String onItem=upload(cafe);
        String onArchivedItem=upload(cafe);
        String logo=upload(cafe);
        String recent=upload(cafe);
        String fromBefore=upload(cafe);
        String forgotten=upload(cafe);
        String ofOther=upload(other);
        itemWith(onItem);
        ok(as(cafe.token(), delete("/api/item/deleteItem/"+itemWith(onArchivedItem))));
        ok(as(cafe.token(), json(put("/api/cafe/settings"), "{\"name\":\"X\",\"serviceRate\":0.1,\"logo\":\""+logo+"\"}")));
        for(String url:List.of(onItem, onArchivedItem, logo, forgotten, ofOther)){
            setAge(url, hoursAgo(25));
        }
        setAge(recent, hoursAgo(23));
        setAge(fromBefore, null);
        String fresh=upload(cafe);
        fails(404, "image not found", get(forgotten));
        for(String url:List.of(onItem, onArchivedItem, logo, recent, fromBefore, ofOther, fresh)){
            ok(get(url));
        }
        // The other cafe's forgotten photo goes with its own next upload.
        upload(other);
        fails(404, "image not found", get(ofOther));
    }
    @Test
    void refusedFile_cleansNothing() throws Exception{
        String forgotten=upload(cafe);
        setAge(forgotten, hoursAgo(25));
        fails(400, "image must be JPEG, PNG or WebP", as(cafe.token(), multipart("/api/item/uploadImage").file(new MockMultipartFile("file", "text".getBytes()))));
        ok(get(forgotten));
    }
    @Test
    void parallelUploads_canNotPassTheCap() throws Exception{
        fill(cafe, MAX-2, hoursAgo(1));
        ExecutorService pool=Executors.newFixedThreadPool(6);
        try{
            List<Future<Integer>> calls=new ArrayList<>();
            for(int i=0;i<6;i++){
                calls.add(pool.submit(()->mockMvc.perform(uploadTo(cafe)).andReturn().getResponse().getStatus()));
            }
            int saved=0;
            for(Future<Integer> call:calls){
                saved+=call.get()==200?1:0;
            }
            assertEquals(2, saved);
            assertEquals(MAX, count(cafe));
        }finally{
            pool.shutdown();
        }
    }
}
