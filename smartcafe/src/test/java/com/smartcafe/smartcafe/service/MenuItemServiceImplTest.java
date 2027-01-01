package com.smartcafe.smartcafe.service;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import java.time.Duration;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.Category;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.repository.CategoryRepository;
import com.smartcafe.smartcafe.repository.MenuImageRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
public class MenuItemServiceImplTest {
    private final MenuItemRepository menuItemRepository=mock(MenuItemRepository.class);
    private final CategoryRepository categoryRepository=mock(CategoryRepository.class);
    private final MenuItemServiceImpl service=new MenuItemServiceImpl(menuItemRepository, categoryRepository, mock(MenuImageRepository.class), mock(MenuImages.class));
    private final Category category=new Category();
    @BeforeEach
    void setup(){
        category.setId(1);
        when(categoryRepository.findById(1)).thenReturn(Optional.of(category));
        when(menuItemRepository.save(any())).thenAnswer(call->call.getArgument(0));
    }
    private String savedImage(String image){
        MenuItem item=new MenuItem();
        item.setName("Latte");
        item.setPrice(10);
        item.setCategory(category);
        item.setImage(image);
        return service.addnewItem(item).getImage();
    }
    @ParameterizedTest
    @ValueSource(strings={"https://a", "http://cdn.test/a.png", "HTTPS://cdn.test/a.png", "https://cdn.test//a/?w=400&h=1#x", "https://?x",
        "/api/item/image/0a1b-2c", "latte.jpg", "Latte 2 (big)_v1.final.PNG", "a.b", "a..b", "قهوة تركي.webp"})
    void goodImage_isSaved(String image){
        assertEquals(image, savedImage(image));
    }
    @ParameterizedTest
    @ValueSource(strings={"https://", "https:///a.png", "https://a.test/a b.png", "https://a.test/\"x", "https://a.test/<b>", "https://<", "ftp://a.test/a.png",
        "/api/item/image/", "/api/item/image/a/b", "latte", "latte.", "latte.abcdef", ".jpg", "../a.png", "a/b.png", "a.jp-g", "javascript:alert(1)"})
    void badImage_isRefused(String image){
        assertEquals("invalid image", assertThrows(BusinessException.class, ()->savedImage(image)).getMessage());
    }
    @Test
    void blankImage_isSavedAsNone(){
        assertNull(savedImage(null));
        assertNull(savedImage("  "));
    }
    @Test
    void slowPatterns_areRefusedQuickly(){
        for(String image:new String[]{"https://"+"a".repeat(246)+"\"", "a"+".".repeat(254), "a"+".a".repeat(126)+"/"}){
            assertTimeoutPreemptively(Duration.ofSeconds(1), ()->assertThrows(BusinessException.class, ()->savedImage(image)));
        }
    }
}
