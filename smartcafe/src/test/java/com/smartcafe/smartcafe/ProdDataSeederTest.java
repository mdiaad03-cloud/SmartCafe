package com.smartcafe.smartcafe;
import static org.assertj.core.api.Assertions.assertThat;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
import com.smartcafe.smartcafe.repository.CategoryRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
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
    @Test
    void prodProfile_seedsCategoriesMenuItemsAndTables() {
        assertThat(categoryRepository.count()).isEqualTo(7);
        assertThat(menuItemRepository.count()).isEqualTo(21);
        assertThat(cafeTableRepository.count()).isEqualTo(4);
        assertThat(cafeTableRepository.findAll()).allMatch(t -> t.getQrToken() != null && t.getSeats() == 4);
    }
}
