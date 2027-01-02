package com.smartcafe.smartcafe;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.entry;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import com.smartcafe.smartcafe.config.ProdDataSeeder;
import com.smartcafe.smartcafe.model.Cafe;
import com.smartcafe.smartcafe.model.Category;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.repository.CafeRepository;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
import com.smartcafe.smartcafe.repository.CategoryRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
import com.smartcafe.smartcafe.tenant.TenantContext;
@SpringBootTest
@ActiveProfiles("prod")
@TestPropertySource(properties={
    "SPRING_DATASOURCE_URL=jdbc:h2:mem:prodseeddb;DB_CLOSE_DELAY=-1",
    "SPRING_DATASOURCE_USERNAME=sa",
    "SPRING_DATASOURCE_PASSWORD=",
    "APP_JWT_SECRET=prod-seed-test-jwt-secret-key-min-32-chars!",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.jpa.hibernate.ddl-auto=create-drop"
})
public class ProdDataSeederTest {
    @Autowired
    private CategoryRepository categoryRepository;
    @Autowired
    private MenuItemRepository menuItemRepository;
    @Autowired
    private CafeTableRepository cafeTableRepository;
    @Autowired
    private ProdDataSeeder prodDataSeeder;
    @Autowired
    private CafeRepository cafeRepository;
    @BeforeEach
    void workInFirstCafe() {
        TenantContext.set(Cafe.FIRST_ID);
    }
    @AfterEach
    void leaveCafe() {
        TenantContext.clear();
    }
    @Test
    void prodProfile_seedsOnlyTheFirstCafe() {
        assertThat(cafeRepository.findAll()).singleElement().satisfies(cafe -> {
            assertThat(cafe.getId()).isEqualTo(Cafe.FIRST_ID);
            assertThat(cafe.getSlug()).isEqualTo("demo");
            assertThat(cafe.getPlan()).isEqualTo("PRO");
            assertThat(cafe.isTrial()).isFalse();
        });
        assertThat(TenantContext.<Long>call(2, menuItemRepository::count)).isZero();
        assertThat(TenantContext.<Long>call(TenantContext.ROOT, menuItemRepository::count)).isEqualTo(21);
    }
    @Test
    void prodProfile_seedsCategoriesMenuItemsAndTables() {
        assertThat(categoryRepository.count()).isEqualTo(7);
        assertThat(menuItemRepository.count()).isEqualTo(21);
        assertThat(cafeTableRepository.count()).isEqualTo(4);
        assertThat(cafeTableRepository.findAll()).allMatch(t -> t.getQrToken() != null && t.getSeats() == 4);
    }
    private Map<String, String> categoryNames() {
        return categoryRepository.findAll().stream().collect(Collectors.toMap(Category::getName, Category::getNameAr));
    }
    private Map<String, String> itemNames() {
        return menuItemRepository.findAll().stream().collect(Collectors.toMap(MenuItem::getName, MenuItem::getNameAr));
    }
    private void setNameAr(String name, String nameAr) {
        MenuItem item = menuItemRepository.findAll().stream().filter(m -> m.getName().equals(name)).findFirst().orElseThrow();
        item.setNameAr(nameAr);
        menuItemRepository.save(item);
    }
    @Test
    void prodProfile_seedsArabicNames() {
        assertThat(categoryNames()).containsOnly(
            entry("Drinks", "مشروبات"),
            entry("Espresso & Coffee", "إسبريسو وقهوة"),
            entry("Iced Coffee", "قهوة مثلجة"),
            entry("Frappuccino", "فرابتشينو"),
            entry("Matcha & Tea", "ماتشا وشاي"),
            entry("Refreshers", "مشروبات منعشة"),
            entry("Bakery", "مخبوزات"));
        assertThat(itemNames()).containsOnly(
            entry("Latte", "لاتيه"),
            entry("Iced Spanish Latte", "آيس سبانيش لاتيه"),
            entry("Iced Caramel Macchiato", "آيس كراميل ماكياتو"),
            entry("Iced White Chocolate Mocha", "آيس وايت شوكليت موكا"),
            entry("Iced Americano", "آيس أمريكانو"),
            entry("Cold Brew", "كولد برو"),
            entry("V60 Ethiopian Guji", "V60 إثيوبي جوجي"),
            entry("Cappuccino", "كابتشينو"),
            entry("Flat White", "فلات وايت"),
            entry("Double Espresso", "دبل إسبريسو"),
            entry("Caramel Frappuccino", "كراميل فرابتشينو"),
            entry("Java Chip Frappuccino", "جافا تشيب فرابتشينو"),
            entry("Mocha Frappuccino", "موكا فرابتشينو"),
            entry("Iced Matcha Latte", "آيس ماتشا لاتيه"),
            entry("Chai Tea Latte", "شاي لاتيه بالتوابل"),
            entry("Karkadeh Berry Cooler", "كركديه بالتوت"),
            entry("Strawberry Acai Refresher", "فراولة وأساي"),
            entry("Mango Dragonfruit Refresher", "مانجو ودراجون فروت"),
            entry("Fresh Mango Cooler", "مانجو فريش"),
            entry("Butter Croissant", "كرواسون زبدة"),
            entry("Chocolate Muffin", "مافن شوكولاتة"));
    }
    @Test
    void backfill_fillsOnlyNullArabicNames() {
        Category bakery = categoryRepository.findAll().stream().filter(c -> c.getName().equals("Bakery")).findFirst().orElseThrow();
        bakery.setNameAr(null);
        categoryRepository.save(bakery);
        setNameAr("Latte", null);
        setNameAr("Cold Brew", "");
        setNameAr("Flat White", "اسم المالك");
        MenuItem own = new MenuItem();
        own.setName("Owner Special");
        own = menuItemRepository.save(own);
        try {
            prodDataSeeder.run();
            assertThat(menuItemRepository.findById(own.getId()).orElseThrow().getNameAr()).isNull();
            menuItemRepository.deleteById(own.getId());
            assertThat(categoryNames()).containsEntry("Bakery", "مخبوزات");
            assertThat(itemNames()).hasSize(21).containsEntry("Latte", "لاتيه").containsEntry("Cold Brew", "").containsEntry("Flat White", "اسم المالك");
        } finally {
            menuItemRepository.deleteById(own.getId());
            setNameAr("Cold Brew", "كولد برو");
            setNameAr("Flat White", "فلات وايت");
        }
    }
}
