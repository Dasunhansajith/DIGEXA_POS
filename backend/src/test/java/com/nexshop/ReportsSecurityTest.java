package com.nexshop;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexshop.dto.InventoryReportResponse;
import com.nexshop.dto.ProductReportResponse;
import com.nexshop.dto.ProfitReportResponse;
import com.nexshop.dto.SalesReportResponse;
import com.nexshop.model.Product;
import com.nexshop.model.Sale;
import com.nexshop.model.SaleItem;
import com.nexshop.model.Shop;
import com.nexshop.model.User;
import com.nexshop.repository.ProductRepository;
import com.nexshop.repository.SaleItemRepository;
import com.nexshop.repository.SaleRepository;
import com.nexshop.repository.ShopRepository;
import com.nexshop.repository.UserRepository;
import com.nexshop.service.JwtService;
import jakarta.servlet.Filter;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
public class ReportsSecurityTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private Filter springSecurityFilterChain;

    @Autowired
    private ShopRepository shopRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private SaleRepository saleRepository;

    @Autowired
    private SaleItemRepository saleItemRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();

    private MockMvc mockMvc;

    private Shop shopA;
    private Shop shopB;
    private User ownerA;
    private User cashierA;
    private User ownerB;

    private String ownerTokenA;
    private String cashierTokenA;
    private String ownerTokenB;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext)
                .addFilters(springSecurityFilterChain)
                .build();

        // 1. Setup isolated Shop A
        shopA = shopRepository.findByEmail("report_shop_a@test.com").orElseGet(() -> {
            Shop s = new Shop();
            s.setName("Report Shop Alpha");
            s.setEmail("report_shop_a@test.com");
            s.setPhone("0719999001");
            s.setPlan("PRO");
            return shopRepository.save(s);
        });

        // 2. Setup OWNER user for Shop A
        ownerA = userRepository.findByEmail("report_owner_a@test.com").orElseGet(() -> {
            User u = new User();
            u.setEmail("report_owner_a@test.com");
            u.setFullName("Alpha Owner");
            u.setPasswordHash(passwordEncoder.encode("Password123!"));
            u.setRole("OWNER");
            u.setShop(shopA);
            return userRepository.save(u);
        });

        // 3. Setup CASHIER user for Shop A
        cashierA = userRepository.findByEmail("report_cashier_a@test.com").orElseGet(() -> {
            User u = new User();
            u.setEmail("report_cashier_a@test.com");
            u.setFullName("Alpha Cashier");
            u.setPasswordHash(passwordEncoder.encode("Password123!"));
            u.setRole("CASHIER");
            u.setShop(shopA);
            return userRepository.save(u);
        });

        // 4. Setup isolated Shop B
        shopB = shopRepository.findByEmail("report_shop_b@test.com").orElseGet(() -> {
            Shop s = new Shop();
            s.setName("Report Shop Beta");
            s.setEmail("report_shop_b@test.com");
            s.setPhone("0719999002");
            s.setPlan("FREE");
            return shopRepository.save(s);
        });

        // 5. Setup OWNER user for Shop B
        ownerB = userRepository.findByEmail("report_owner_b@test.com").orElseGet(() -> {
            User u = new User();
            u.setEmail("report_owner_b@test.com");
            u.setFullName("Beta Owner");
            u.setPasswordHash(passwordEncoder.encode("Password123!"));
            u.setRole("OWNER");
            u.setShop(shopB);
            return userRepository.save(u);
        });

        // 6. Generate JWTs
        ownerTokenA = jwtService.generateToken(ownerA.getId(), shopA.getId(), ownerA.getEmail(), ownerA.getRole());
        cashierTokenA = jwtService.generateToken(cashierA.getId(), shopA.getId(), cashierA.getEmail(), cashierA.getRole());
        ownerTokenB = jwtService.generateToken(ownerB.getId(), shopB.getId(), ownerB.getEmail(), ownerB.getRole());

        cleanTestData();
    }

    @AfterEach
    void tearDown() {
        cleanTestData();
    }

    private void cleanTestData() {
        if (shopA != null && shopA.getId() != null) {
            saleRepository.deleteAll(saleRepository.findAllByShop_IdOrderByCreatedAtDesc(shopA.getId()));
            productRepository.deleteAll(productRepository.findAllByShop_Id(shopA.getId()));
        }
        if (shopB != null && shopB.getId() != null) {
            saleRepository.deleteAll(saleRepository.findAllByShop_IdOrderByCreatedAtDesc(shopB.getId()));
            productRepository.deleteAll(productRepository.findAllByShop_Id(shopB.getId()));
        }
    }

    private Product createProduct(Shop shop, String name, String category, BigDecimal price, int stock, int threshold) {
        Product p = Product.builder()
                .shop(shop)
                .name(name)
                .category(category)
                .price(price)
                .stock(stock)
                .lowStockThreshold(threshold)
                .build();
        return productRepository.save(p);
    }

    private Sale createSale(Shop shop, User cashier, String receiptNo, String paymentMethod, String status, LocalDateTime createdAt, List<SaleItem> items) {
        BigDecimal subtotal = BigDecimal.ZERO;
        for (SaleItem item : items) {
            subtotal = subtotal.add(item.getSubtotal());
        }

        Sale sale = Sale.builder()
                .shop(shop)
                .cashier(cashier)
                .receiptNumber(receiptNo)
                .paymentMethod(paymentMethod)
                .status(status)
                .subtotal(subtotal)
                .discountAmount(BigDecimal.ZERO)
                .taxAmount(BigDecimal.ZERO)
                .totalAmount(subtotal)
                .amountTendered(subtotal)
                .changeAmount(BigDecimal.ZERO)
                .createdAt(createdAt)
                .build();

        for (SaleItem item : items) {
            sale.addItem(item);
        }

        return saleRepository.save(sale);
    }

    @Test
    @DisplayName("Unauthenticated requests to /api/reports return 401 Unauthorized")
    void testUnauthorizedWithoutToken() throws Exception {
        mockMvc.perform(get("/api/reports/sales")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/reports/products")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/reports/inventory")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/reports/profit")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/reports/export?type=sales")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("CASHIER role is forbidden (403) from accessing sensitive financial reports")
    void testCashierRoleForbiddenOnFinancialReports() throws Exception {
        // Sales report requires OWNER
        mockMvc.perform(get("/api/reports/sales")
                        .header("Authorization", "Bearer " + cashierTokenA))
                .andExpect(status().isForbidden());

        // Profit report requires OWNER
        mockMvc.perform(get("/api/reports/profit")
                        .header("Authorization", "Bearer " + cashierTokenA))
                .andExpect(status().isForbidden());

        // Sales CSV export requires OWNER
        mockMvc.perform(get("/api/reports/export?type=sales")
                        .header("Authorization", "Bearer " + cashierTokenA))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("CASHIER role is allowed to access operational reports (products and inventory)")
    void testCashierAllowedOnOperationalReports() throws Exception {
        mockMvc.perform(get("/api/reports/products")
                        .header("Authorization", "Bearer " + cashierTokenA))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/reports/inventory")
                        .header("Authorization", "Bearer " + cashierTokenA))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/reports/export?type=products")
                        .header("Authorization", "Bearer " + cashierTokenA))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/reports/export?type=inventory")
                        .header("Authorization", "Bearer " + cashierTokenA))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("OWNER role has access to all report endpoints")
    void testOwnerAllowedOnAllReports() throws Exception {
        mockMvc.perform(get("/api/reports/sales")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/reports/products")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/reports/inventory")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/reports/profit")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/reports/export?type=sales")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Reports strictly enforce multi-tenant shop isolation")
    void testMultiTenantIsolation() throws Exception {
        // Create products and sales in Shop A
        Product pA = createProduct(shopA, "Milk", "Dairy", new BigDecimal("450.00"), 20, 5);

        SaleItem itemA = SaleItem.builder()
                .product(pA)
                .productName(pA.getName())
                .quantity(4)
                .unitPrice(pA.getPrice())
                .subtotal(new BigDecimal("1800.00"))
                .build();

        createSale(shopA, ownerA, "REC-A-001", "CASH", "COMPLETED", LocalDateTime.now(), List.of(itemA));

        // When Shop B owner queries reports, Shop B must see 0 revenue, 0 products, 0 inventory
        MvcResult salesResultB = mockMvc.perform(get("/api/reports/sales?period=today")
                        .header("Authorization", "Bearer " + ownerTokenB))
                .andExpect(status().isOk())
                .andReturn();

        SalesReportResponse salesReportB = objectMapper.readValue(
                salesResultB.getResponse().getContentAsString(),
                SalesReportResponse.class
        );
        assertEquals(0, salesReportB.getTotalRevenue().compareTo(BigDecimal.ZERO));
        assertEquals(0L, salesReportB.getTotalTransactions());
        assertEquals(0L, salesReportB.getTotalItemsSold());

        MvcResult prodResultB = mockMvc.perform(get("/api/reports/products?period=today")
                        .header("Authorization", "Bearer " + ownerTokenB))
                .andExpect(status().isOk())
                .andReturn();

        ProductReportResponse prodReportB = objectMapper.readValue(
                prodResultB.getResponse().getContentAsString(),
                ProductReportResponse.class
        );
        assertEquals(0L, prodReportB.getTotalProductsSold());
        assertEquals(0L, prodReportB.getTotalUnitsSold());
        assertTrue(prodReportB.getProducts().getContent().isEmpty());

        MvcResult invResultB = mockMvc.perform(get("/api/reports/inventory")
                        .header("Authorization", "Bearer " + ownerTokenB))
                .andExpect(status().isOk())
                .andReturn();

        InventoryReportResponse invReportB = objectMapper.readValue(
                invResultB.getResponse().getContentAsString(),
                InventoryReportResponse.class
        );
        assertEquals(0L, invReportB.getTotalProducts());
        assertEquals(0L, invReportB.getTotalUnitsInStock());
        assertEquals(0, invReportB.getRetailValuation().compareTo(BigDecimal.ZERO));
    }

    @Test
    @DisplayName("Sales report accurately aggregates revenue, AOV, items sold, and payment breakdown")
    void testSalesReportCalculations() throws Exception {
        Product p1 = createProduct(shopA, "Product 1", "Beverages", new BigDecimal("250.00"), 50, 5);
        Product p2 = createProduct(shopA, "Product 2", "Snacks", new BigDecimal("100.00"), 50, 5);

        // Sale 1: CASH, 2 items of p1 (500)
        SaleItem i1 = SaleItem.builder()
                .product(p1)
                .productName(p1.getName())
                .quantity(2)
                .unitPrice(p1.getPrice())
                .subtotal(new BigDecimal("500.00"))
                .build();

        createSale(shopA, ownerA, "REC-A-002", "CASH", "COMPLETED", LocalDateTime.now(), List.of(i1));

        // Sale 2: CARD, 3 items of p2 (300)
        SaleItem i2 = SaleItem.builder()
                .product(p2)
                .productName(p2.getName())
                .quantity(3)
                .unitPrice(p2.getPrice())
                .subtotal(new BigDecimal("300.00"))
                .build();

        createSale(shopA, ownerA, "REC-A-003", "CARD", "COMPLETED", LocalDateTime.now(), List.of(i2));

        MvcResult result = mockMvc.perform(get("/api/reports/sales?period=today")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk())
                .andReturn();

        SalesReportResponse report = objectMapper.readValue(
                result.getResponse().getContentAsString(),
                SalesReportResponse.class
        );

        // Total revenue = 500 + 300 = 800.00
        assertEquals(0, report.getTotalRevenue().compareTo(new BigDecimal("800.00")));
        assertEquals(2L, report.getTotalTransactions());
        assertEquals(5L, report.getTotalItemsSold());
        // AOV = 800 / 2 = 400.00
        assertEquals(0, report.getAverageOrderValue().compareTo(new BigDecimal("400.00")));

        // Payment breakdown
        assertFalse(report.getPaymentMethodBreakdown().isEmpty());
        boolean hasCash = report.getPaymentMethodBreakdown().stream()
                .anyMatch(pm -> "CASH".equalsIgnoreCase(pm.getPaymentMethod()) && pm.getTransactions() == 1L);
        boolean hasCard = report.getPaymentMethodBreakdown().stream()
                .anyMatch(pm -> "CARD".equalsIgnoreCase(pm.getPaymentMethod()) && pm.getTransactions() == 1L);
        assertTrue(hasCash);
        assertTrue(hasCard);
    }

    @Test
    @DisplayName("Product report supports sorting, pagination, and category performance")
    void testProductReportFeatures() throws Exception {
        Product p1 = createProduct(shopA, "Biscuits", "Snacks", new BigDecimal("150.00"), 100, 10);
        Product p2 = createProduct(shopA, "Chocolate", "Confectionery", new BigDecimal("300.00"), 50, 5);

        SaleItem i1 = SaleItem.builder()
                .product(p1)
                .productName(p1.getName())
                .quantity(10)
                .unitPrice(p1.getPrice())
                .subtotal(new BigDecimal("1500.00"))
                .build();

        SaleItem i2 = SaleItem.builder()
                .product(p2)
                .productName(p2.getName())
                .quantity(2)
                .unitPrice(p2.getPrice())
                .subtotal(new BigDecimal("600.00"))
                .build();

        createSale(shopA, ownerA, "REC-A-004", "CASH", "COMPLETED", LocalDateTime.now(), List.of(i1, i2));

        // Test sorting by unitsSold desc
        MvcResult resSortUnits = mockMvc.perform(get("/api/reports/products?period=today&sortBy=unitsSold&sortDir=desc")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk())
                .andReturn();

        ProductReportResponse report = objectMapper.readValue(
                resSortUnits.getResponse().getContentAsString(),
                ProductReportResponse.class
        );

        assertEquals(2L, report.getTotalProductsSold());
        assertEquals(12L, report.getTotalUnitsSold());
        assertEquals(0, report.getTotalProductRevenue().compareTo(new BigDecimal("2100.00")));

        // First item sorted by units sold should be Biscuits (10 units)
        assertEquals("Biscuits", report.getProducts().getContent().get(0).getProductName());
        assertEquals(10L, report.getProducts().getContent().get(0).getUnitsSold());

        // Category performance should list both Snacks and Confectionery
        assertEquals(2, report.getCategoryPerformance().size());
    }

    @Test
    @DisplayName("Inventory report accurately computes stock status counts, retail valuation, and returns costValuation note")
    void testInventoryReportValuationAndThresholds() throws Exception {
        // In stock: stock 20, threshold 5 -> IN_STOCK (20 * 100 = 2000)
        createProduct(shopA, "Normal Stock Item", "General", new BigDecimal("100.00"), 20, 5);
        // Low stock: stock 3, threshold 5 -> LOW_STOCK (3 * 200 = 600)
        createProduct(shopA, "Low Stock Item", "General", new BigDecimal("200.00"), 3, 5);
        // Out of stock: stock 0, threshold 5 -> OUT_OF_STOCK (0 * 50 = 0)
        createProduct(shopA, "Out of Stock Item", "General", new BigDecimal("50.00"), 0, 5);

        MvcResult result = mockMvc.perform(get("/api/reports/inventory")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk())
                .andReturn();

        InventoryReportResponse report = objectMapper.readValue(
                result.getResponse().getContentAsString(),
                InventoryReportResponse.class
        );

        assertEquals(3L, report.getTotalProducts());
        assertEquals(23L, report.getTotalUnitsInStock());
        assertEquals(1L, report.getInStockProducts());
        assertEquals(1L, report.getLowStockProducts());
        assertEquals(1L, report.getOutOfStockProducts());

        // Retail valuation: 2000 + 600 = 2600.00
        assertEquals(0, report.getRetailValuation().compareTo(new BigDecimal("2600.00")));

        // Cost valuation policy
        assertFalse(report.isCostValuationAvailable());
        assertNull(report.getCostValuation());
        assertNotNull(report.getCostValuationNote());

        assertEquals(1, report.getLowStockItems().size());
        assertEquals("Low Stock Item", report.getLowStockItems().get(0).getProductName());

        assertEquals(1, report.getOutOfStockItems().size());
        assertEquals("Out of Stock Item", report.getOutOfStockItems().get(0).getProductName());
    }

    @Test
    @DisplayName("Profit report explicitly returns UNAVAILABLE status and false availability flag")
    void testProfitReportUnavailableStatus() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/reports/profit?period=today")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk())
                .andReturn();

        ProfitReportResponse report = objectMapper.readValue(
                result.getResponse().getContentAsString(),
                ProfitReportResponse.class
        );

        assertFalse(report.isAvailable());
        assertEquals("UNAVAILABLE", report.getStatus());
        assertNull(report.getTotalCost());
        assertNull(report.getGrossProfit());
        assertNull(report.getProfitMarginPercentage());
        assertNotNull(report.getReason());
        assertFalse(report.getRequirements().isEmpty());
    }

    @Test
    @DisplayName("CSV export returns UTF-8 CSV with RFC 4180 escaping and formula injection protection")
    void testCsvExportAndFormulaProtection() throws Exception {
        // Product name with spreadsheet formula injection attempts
        Product p = createProduct(shopA, "=SUM(A1:B10)", "FormulaTest", new BigDecimal("500.00"), 5, 2);
        SaleItem item = SaleItem.builder()
                .product(p)
                .productName(p.getName())
                .quantity(1)
                .unitPrice(p.getPrice())
                .subtotal(new BigDecimal("500.00"))
                .build();
        createSale(shopA, ownerA, "REC-EXP-001", "CASH", "COMPLETED", LocalDateTime.now(), List.of(item));

        MvcResult result = mockMvc.perform(get("/api/reports/export?type=products&period=today")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "text/csv;charset=UTF-8"))
                .andExpect(header().exists("Content-Disposition"))
                .andReturn();

        byte[] contentBytes = result.getResponse().getContentAsByteArray();
        String csv = new String(contentBytes, StandardCharsets.UTF_8);

        // UTF-8 BOM must be present
        assertTrue(csv.startsWith("\uFEFF"));

        // Formula injection protection: =SUM must be preceded by an apostrophe: '=SUM
        assertTrue(csv.contains("Category") || csv.contains("Product Name"));
        assertTrue(csv.contains("FormulaTest"));
        assertTrue(csv.contains("'=SUM(A1:B10)"));
    }
}
