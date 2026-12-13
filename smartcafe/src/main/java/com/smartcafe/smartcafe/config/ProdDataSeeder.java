package com.smartcafe.smartcafe.config;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import com.smartcafe.smartcafe.model.CafeTable;
import com.smartcafe.smartcafe.model.Category;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.repository.CafeTableRepository;
import com.smartcafe.smartcafe.repository.CategoryRepository;
import com.smartcafe.smartcafe.repository.MenuItemRepository;
import lombok.AllArgsConstructor;
@Component
@Profile("prod")
@AllArgsConstructor
public class ProdDataSeeder implements CommandLineRunner {
    private final CategoryRepository categoryRepository;
    private final MenuItemRepository menuItemRepository;
    private final CafeTableRepository cafeTableRepository;
    @Override
    public void run(String... args) {
        if (categoryRepository.count() == 0 && menuItemRepository.count() == 0) {
            seedMenu();
        }
        if (cafeTableRepository.count() == 0) {
            seedTables();
        }
    }
    private Category addCategory(String name) {
        Category category = new Category();
        category.setName(name);
        return categoryRepository.save(category);
    }
    private void addItem(String name, double price, String image, Category category) {
        MenuItem item = new MenuItem();
        item.setName(name);
        item.setPrice(price);
        item.setImage(image);
        item.setAvailable(true);
        item.setCategory(category);
        menuItemRepository.save(item);
    }
    private void seedMenu() {
        Category drinks = addCategory("Drinks");
        Category espresso = addCategory("Espresso & Coffee");
        Category iced = addCategory("Iced Coffee");
        Category frappuccino = addCategory("Frappuccino");
        Category matcha = addCategory("Matcha & Tea");
        Category refreshers = addCategory("Refreshers");
        Category bakery = addCategory("Bakery");
        addItem("Latte", 45.5, "latte.jpg", drinks);
        addItem("Iced Spanish Latte", 85.0, null, iced);
        addItem("Iced Caramel Macchiato", 95.0, null, iced);
        addItem("Iced White Chocolate Mocha", 100.0, null, iced);
        addItem("Iced Americano", 70.0, null, iced);
        addItem("Cold Brew", 80.0, null, iced);
        addItem("V60 Ethiopian Guji", 95.0, null, espresso);
        addItem("Cappuccino", 75.0, null, espresso);
        addItem("Flat White", 80.0, null, espresso);
        addItem("Double Espresso", 60.0, null, espresso);
        addItem("Caramel Frappuccino", 110.0, null, frappuccino);
        addItem("Java Chip Frappuccino", 115.0, null, frappuccino);
        addItem("Mocha Frappuccino", 110.0, null, frappuccino);
        addItem("Iced Matcha Latte", 95.0, null, matcha);
        addItem("Chai Tea Latte", 85.0, null, matcha);
        addItem("Karkadeh Berry Cooler", 65.0, null, refreshers);
        addItem("Strawberry Acai Refresher", 90.0, null, refreshers);
        addItem("Mango Dragonfruit Refresher", 95.0, null, refreshers);
        addItem("Fresh Mango Cooler", 75.0, null, refreshers);
        addItem("Butter Croissant", 65.0, null, bakery);
        addItem("Chocolate Muffin", 70.0, null, bakery);
    }
    private void seedTables() {
        for (int i = 1; i <= 4; i++) {
            CafeTable table = new CafeTable();
            table.setNumber(i);
            table.setSeats(4);
            table.setStatus("AVAILABLE");
            cafeTableRepository.save(table);
        }
    }
}
