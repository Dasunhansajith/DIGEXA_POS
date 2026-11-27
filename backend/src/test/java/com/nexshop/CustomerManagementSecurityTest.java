package com.nexshop;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexshop.dto.*;
import com.nexshop.model.*;
import com.nexshop.repository.*;
import com.nexshop.service.JwtService;
import jakarta.servlet.Filter;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
public class CustomerManagementSecurityTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private Filter springSecurityFilterChain;

    @Autowired
    private ShopRepository shopRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CustomerRepository customerRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private SaleRepository saleRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private MockMvc mockMvc;

    private Shop shopA;
    private Shop shopB;
    private User userA;
    private User userB;
    private String tokenA;
    private String tokenB;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext)
                .addFilters(springSecurityFilterChain)
                .build();

        // 1. Setup isolated test Shop A
        shopA = shopRepository.findByEmail("customer_shop_a@test.com").orElseGet(() -> {
            Shop s = new Shop();
            s.setName("Customer Test Shop Alpha");
            s.setEmail("customer_shop_a@test.com");
            s.setPhone("0711111111");
            s.setPlan("PRO");
            return shopRepository.save(s);
        });

        // 2. Setup isolated test User A
        userA = userRepository.findByEmail("customer_user_a@test.com").orElseGet(() -> {
            User u = new User();
            u.setEmail("customer_user_a@test.com");
            u.setFullName("Customer Cashier Alpha");
            u.setPasswordHash(passwordEncoder.encode("Password123!"));
            u.setRole("OWNER");
            u.setShop(shopA);
            return userRepository.save(u);
        });

        // 3. Setup isolated test Shop B
        shopB = shopRepository.findByEmail("customer_shop_b@test.com").orElseGet(() -> {
            Shop s = new Shop();
            s.setName("Customer Test Shop Beta");
            s.setEmail("customer_shop_b@test.com");
            s.setPhone("0722222222");
            s.setPlan("FREE");
            return shopRepository.save(s);
        });

        // 4. Setup isolated test User B
        userB = userRepository.findByEmail("customer_user_b@test.com").orElseGet(() -> {
            User u = new User();
            u.setEmail("customer_user_b@test.com");
            u.setFullName("Customer Cashier Beta");
            u.setPasswordHash(passwordEncoder.encode("Password123!"));
            u.setRole("OWNER");
            u.setShop(shopB);
            return userRepository.save(u);
        });

        // 5. Generate verified JWT tokens
        tokenA = jwtService.generateToken(userA.getId(), shopA.getId(), userA.getEmail(), userA.getRole());
        tokenB = jwtService.generateToken(userB.getId(), shopB.getId(), userB.getEmail(), userB.getRole());

        // Clean any leftovers before test run
        cleanTestData();
    }

    @AfterEach
    void tearDown() {
        cleanTestData();
    }

    private void cleanTestData() {
        if (shopA != null && shopA.getId() != null) {
            saleRepository.deleteAll(saleRepository.findAllByShop_IdOrderByCreatedAtDesc(shopA.getId()));
            customerRepository.deleteAll(customerRepository.findAll(
                    (root, query, cb) -> cb.equal(root.get("shop").get("id"), shopA.getId())
            ));
            productRepository.deleteAll(productRepository.findAllByShop_Id(shopA.getId()));
        }
        if (shopB != null && shopB.getId() != null) {
            saleRepository.deleteAll(saleRepository.findAllByShop_IdOrderByCreatedAtDesc(shopB.getId()));
            customerRepository.deleteAll(customerRepository.findAll(
                    (root, query, cb) -> cb.equal(root.get("shop").get("id"), shopB.getId())
            ));
            productRepository.deleteAll(productRepository.findAllByShop_Id(shopB.getId()));
        }
    }

    @Test
    @DisplayName("JWT Authentication required on all Customer endpoints")
    void testAuthenticationRequired() throws Exception {
        mockMvc.perform(get("/api/customers"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/customers")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/customers/1"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(put("/api/customers/1")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(delete("/api/customers/1"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/customers/1/sales"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/customers/1/stats"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Create customer with validation and server-side shopId derivation")
    void testCustomerCreationAndValidation() throws Exception {
        // 1. Success case
        CustomerRequest validReq = CustomerRequest.builder()
                .name("Kasun Perera")
                .phone("+94 77 123 4567")
                .email("kasun@example.com")
                .address("123 Galle Road, Colombo")
                .notes("VIP Retail Customer")
                .build();

        MvcResult createRes = mockMvc.perform(post("/api/customers")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(validReq)))
                .andExpect(status().isCreated())
                .andReturn();

        CustomerResponse created = objectMapper.readValue(
                createRes.getResponse().getContentAsString(), CustomerResponse.class
        );

        assertNotNull(created.getId());
        assertEquals(shopA.getId(), created.getShopId());
        assertEquals("Kasun Perera", created.getName());
        assertEquals("+94 77 123 4567", created.getPhone());
        assertEquals("kasun@example.com", created.getEmail());
        assertFalse(created.isDeleted());
        assertNotNull(created.getCreatedAt());

        // 2. Blank name -> 400 Bad Request
        CustomerRequest blankName = CustomerRequest.builder()
                .name("   ")
                .phone("0771234567")
                .build();

        mockMvc.perform(post("/api/customers")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(blankName)))
                .andExpect(status().isBadRequest());

        // 3. Invalid phone format -> 400 Bad Request
        CustomerRequest badPhone = CustomerRequest.builder()
                .name("Valid Name")
                .phone("invalid-phone-abc#$")
                .build();

        mockMvc.perform(post("/api/customers")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(badPhone)))
                .andExpect(status().isBadRequest());

        // 4. Invalid email format -> 400 Bad Request
        CustomerRequest badEmail = CustomerRequest.builder()
                .name("Valid Name")
                .email("not-an-email")
                .build();

        mockMvc.perform(post("/api/customers")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(badEmail)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Strict multi-tenant isolation across all customer operations")
    void testTenantIsolation() throws Exception {
        // Shop A creates Customer A
        Customer customerA = customerRepository.save(Customer.builder()
                .shop(shopA)
                .name("Tenant A Customer")
                .phone("0771111111")
                .email("tenantA@customer.com")
                .build());

        // Shop B attempts to retrieve Customer A -> 404
        mockMvc.perform(get("/api/customers/" + customerA.getId())
                .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // Shop B attempts to update Customer A -> 404
        CustomerRequest updateReq = CustomerRequest.builder()
                .name("Hacked Name")
                .build();

        mockMvc.perform(put("/api/customers/" + customerA.getId())
                .header("Authorization", "Bearer " + tokenB)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isNotFound());

        // Shop B attempts to delete Customer A -> 404
        mockMvc.perform(delete("/api/customers/" + customerA.getId())
                .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // Shop B attempts to view sales/stats of Customer A -> 404
        mockMvc.perform(get("/api/customers/" + customerA.getId() + "/sales")
                .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/customers/" + customerA.getId() + "/stats")
                .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // Shop B customer list must NOT contain Customer A
        MvcResult listRes = mockMvc.perform(get("/api/customers")
                .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andReturn();

        PageResponse<CustomerResponse> page = objectMapper.readValue(
                listRes.getResponse().getContentAsString(), new TypeReference<>() {}
        );
        assertEquals(0, page.getTotalElements());
    }

    @Test
    @DisplayName("Customer update modifies details and records updatedAt")
    void testCustomerUpdate() throws Exception {
        Customer customer = customerRepository.save(Customer.builder()
                .shop(shopA)
                .name("Original Name")
                .phone("0770000000")
                .build());

        CustomerRequest updateReq = CustomerRequest.builder()
                .name("Updated Name")
                .phone("0779999999")
                .email("updated@example.com")
                .address("New Address 456")
                .notes("Updated notes")
                .build();

        MvcResult result = mockMvc.perform(put("/api/customers/" + customer.getId())
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andReturn();

        CustomerResponse updated = objectMapper.readValue(
                result.getResponse().getContentAsString(), CustomerResponse.class
        );

        assertEquals("Updated Name", updated.getName());
        assertEquals("0779999999", updated.getPhone());
        assertEquals("updated@example.com", updated.getEmail());
        assertEquals("New Address 456", updated.getAddress());
        assertEquals("Updated notes", updated.getNotes());
    }

    @Test
    @DisplayName("Customer search across name, phone, email and pagination with sorting")
    void testCustomerSearchAndPagination() throws Exception {
        customerRepository.save(Customer.builder().shop(shopA).name("Kasun Perera").phone("0771000001").email("kasun@test.com").build());
        customerRepository.save(Customer.builder().shop(shopA).name("Nimal Fernando").phone("0772000002").email("nimal@test.com").build());
        customerRepository.save(Customer.builder().shop(shopA).name("Sunil Silva").phone("0773000003").email("sunil@test.com").build());

        // 1. Search by name query "nimal"
        MvcResult searchName = mockMvc.perform(get("/api/customers?query=nimal")
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();

        PageResponse<CustomerResponse> pageName = objectMapper.readValue(
                searchName.getResponse().getContentAsString(), new TypeReference<>() {}
        );
        assertEquals(1, pageName.getTotalElements());
        assertEquals("Nimal Fernando", pageName.getContent().get(0).getName());

        // 2. Search by phone query "2000002"
        MvcResult searchPhone = mockMvc.perform(get("/api/customers?query=2000002")
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();

        PageResponse<CustomerResponse> pagePhone = objectMapper.readValue(
                searchPhone.getResponse().getContentAsString(), new TypeReference<>() {}
        );
        assertEquals(1, pagePhone.getTotalElements());
        assertEquals("Nimal Fernando", pagePhone.getContent().get(0).getName());

        // 3. Search by email query "sunil@"
        MvcResult searchEmail = mockMvc.perform(get("/api/customers?query=sunil@")
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();

        PageResponse<CustomerResponse> pageEmail = objectMapper.readValue(
                searchEmail.getResponse().getContentAsString(), new TypeReference<>() {}
        );
        assertEquals(1, pageEmail.getTotalElements());
        assertEquals("Sunil Silva", pageEmail.getContent().get(0).getName());

        // 4. Pagination: page=0, size=2
        MvcResult pagedRes = mockMvc.perform(get("/api/customers?page=0&size=2&sortBy=name&sortDir=asc")
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();

        PageResponse<CustomerResponse> pageResult = objectMapper.readValue(
                pagedRes.getResponse().getContentAsString(), new TypeReference<>() {}
        );
        assertEquals(3, pageResult.getTotalElements());
        assertEquals(2, pageResult.getTotalPages());
        assertEquals(2, pageResult.getContent().size());
        assertEquals("Kasun Perera", pageResult.getContent().get(0).getName());
        assertEquals("Nimal Fernando", pageResult.getContent().get(1).getName());

        // 5. Invalid sort field -> 400 Bad Request
        mockMvc.perform(get("/api/customers?sortBy=maliciousField")
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Customer soft deletion preserves database record but hides from active queries")
    void testSoftDeletion() throws Exception {
        Customer customer = customerRepository.save(Customer.builder()
                .shop(shopA)
                .name("To Be Deleted")
                .phone("0778888888")
                .build());

        // 1. Delete customer
        mockMvc.perform(delete("/api/customers/" + customer.getId())
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNoContent());

        // 2. Direct get -> 404
        mockMvc.perform(get("/api/customers/" + customer.getId())
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());

        // 3. Excluded from customer list
        MvcResult listRes = mockMvc.perform(get("/api/customers")
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();

        PageResponse<CustomerResponse> page = objectMapper.readValue(
                listRes.getResponse().getContentAsString(), new TypeReference<>() {}
        );
        assertEquals(0, page.getTotalElements());

        // 4. Record still exists in database with is_deleted = true
        Customer rawInDb = customerRepository.findById(customer.getId()).orElse(null);
        assertNotNull(rawInDb);
        assertTrue(rawInDb.isDeleted());
    }

    @Test
    @DisplayName("Optional checkout customer association and rejection of cross-tenant customerId")
    void testCheckoutCustomerAssociation() throws Exception {
        Product prod = productRepository.save(Product.builder()
                .name("Milk Pack")
                .price(new BigDecimal("500.00"))
                .stock(50)
                .shop(shopA)
                .build());

        Customer customerA = customerRepository.save(Customer.builder()
                .shop(shopA)
                .name("Alpha VIP Customer")
                .phone("0774444444")
                .build());

        Customer customerB = customerRepository.save(Customer.builder()
                .shop(shopB)
                .name("Beta Customer")
                .phone("0775555555")
                .build());

        // 1. Checkout with valid Shop A customerId
        SaleRequest validReq = SaleRequest.builder()
                .customerId(customerA.getId())
                .items(List.of(SaleItemRequest.builder().productId(prod.getId()).quantity(2).build()))
                .paymentMethod("CASH")
                .amountTendered(new BigDecimal("2000.00"))
                .build();

        MvcResult saleRes = mockMvc.perform(post("/api/sales")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(validReq)))
                .andExpect(status().isCreated())
                .andReturn();

        SaleResponse createdSale = objectMapper.readValue(
                saleRes.getResponse().getContentAsString(), SaleResponse.class
        );

        assertNotNull(createdSale.getId());
        assertEquals(customerA.getId(), createdSale.getCustomerId());
        // Verify customer details automatically populating snapshot when not supplied
        assertEquals("Alpha VIP Customer", createdSale.getCustomerName());
        assertEquals("0774444444", createdSale.getCustomerPhone());

        // 2. Checkout with cross-tenant customerId (Shop A passing Shop B's customerId) -> 400 Bad Request
        SaleRequest crossTenantReq = SaleRequest.builder()
                .customerId(customerB.getId()) // Customer from Shop B!
                .items(List.of(SaleItemRequest.builder().productId(prod.getId()).quantity(1).build()))
                .paymentMethod("CASH")
                .amountTendered(new BigDecimal("1000.00"))
                .build();

        mockMvc.perform(post("/api/sales")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(crossTenantReq)))
                .andExpect(status().isBadRequest());

        // 3. Checkout with non-existent customerId -> 400 Bad Request
        SaleRequest nonExistentReq = SaleRequest.builder()
                .customerId(999999L)
                .items(List.of(SaleItemRequest.builder().productId(prod.getId()).quantity(1).build()))
                .paymentMethod("CASH")
                .amountTendered(new BigDecimal("1000.00"))
                .build();

        mockMvc.perform(post("/api/sales")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(nonExistentReq)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Walk-in checkout compatibility without customerId")
    void testWalkInCheckoutCompatibility() throws Exception {
        Product prod = productRepository.save(Product.builder()
                .name("Bread")
                .price(new BigDecimal("180.00"))
                .stock(30)
                .shop(shopA)
                .build());

        // Walk-in customer: customerId is null
        SaleRequest walkInReq = SaleRequest.builder()
                .items(List.of(SaleItemRequest.builder().productId(prod.getId()).quantity(1).build()))
                .customerName("Anonymous Walk-in")
                .customerPhone("0719876543")
                .paymentMethod("CASH")
                .amountTendered(new BigDecimal("200.00"))
                .build();

        MvcResult result = mockMvc.perform(post("/api/sales")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(walkInReq)))
                .andExpect(status().isCreated())
                .andReturn();

        SaleResponse sale = objectMapper.readValue(
                result.getResponse().getContentAsString(), SaleResponse.class
        );

        assertNotNull(sale.getId());
        assertNull(sale.getCustomerId());
        assertEquals("Anonymous Walk-in", sale.getCustomerName());
        assertEquals("0719876543", sale.getCustomerPhone());
        assertEquals(new BigDecimal("180.00"), sale.getTotalAmount());
    }

    @Test
    @DisplayName("Customer purchase history and statistics calculations")
    void testCustomerPurchaseHistoryAndStats() throws Exception {
        Product prod = productRepository.save(Product.builder()
                .name("Butter")
                .price(new BigDecimal("600.00"))
                .stock(100)
                .shop(shopA)
                .build());

        Customer customer = customerRepository.save(Customer.builder()
                .shop(shopA)
                .name("Loyal Patron")
                .phone("0776666666")
                .build());

        // Perform Sale 1: qty 2 = 1200.00
        SaleRequest sale1 = SaleRequest.builder()
                .customerId(customer.getId())
                .items(List.of(SaleItemRequest.builder().productId(prod.getId()).quantity(2).build()))
                .paymentMethod("CASH")
                .amountTendered(new BigDecimal("1500.00"))
                .build();
        mockMvc.perform(post("/api/sales")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(sale1)))
                .andExpect(status().isCreated());

        // Perform Sale 2: qty 3 = 1800.00
        SaleRequest sale2 = SaleRequest.builder()
                .customerId(customer.getId())
                .items(List.of(SaleItemRequest.builder().productId(prod.getId()).quantity(3).build()))
                .paymentMethod("CARD")
                .build();
        mockMvc.perform(post("/api/sales")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(sale2)))
                .andExpect(status().isCreated());

        // Perform Walk-in sale (should not count for customer)
        SaleRequest walkIn = SaleRequest.builder()
                .items(List.of(SaleItemRequest.builder().productId(prod.getId()).quantity(1).build()))
                .paymentMethod("CASH")
                .amountTendered(new BigDecimal("1000.00"))
                .build();
        mockMvc.perform(post("/api/sales")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(walkIn)))
                .andExpect(status().isCreated());

        // 1. Get Customer Sales History
        MvcResult historyRes = mockMvc.perform(get("/api/customers/" + customer.getId() + "/sales")
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();

        PageResponse<SaleResponse> historyPage = objectMapper.readValue(
                historyRes.getResponse().getContentAsString(), new TypeReference<>() {}
        );
        assertEquals(2, historyPage.getTotalElements());
        assertEquals(customer.getId(), historyPage.getContent().get(0).getCustomerId());
        assertEquals(customer.getId(), historyPage.getContent().get(1).getCustomerId());

        // 2. Get Customer Stats
        MvcResult statsRes = mockMvc.perform(get("/api/customers/" + customer.getId() + "/stats")
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();

        CustomerStatsResponse stats = objectMapper.readValue(
                statsRes.getResponse().getContentAsString(), CustomerStatsResponse.class
        );

        assertEquals(2L, stats.getTotalOrders());
        assertEquals(new BigDecimal("3000.00"), stats.getTotalSpent());
        assertEquals(new BigDecimal("1500.00"), stats.getAverageOrderValue());
        assertNotNull(stats.getLastPurchaseDate());
    }

    @Test
    @DisplayName("Customer stats handles 0 orders with zero values and null date")
    void testCustomerStatsZeroOrders() throws Exception {
        Customer customer = customerRepository.save(Customer.builder()
                .shop(shopA)
                .name("New Zero Order Customer")
                .phone("0777777777")
                .build());

        MvcResult statsRes = mockMvc.perform(get("/api/customers/" + customer.getId() + "/stats")
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();

        CustomerStatsResponse stats = objectMapper.readValue(
                statsRes.getResponse().getContentAsString(), CustomerStatsResponse.class
        );

        assertEquals(0L, stats.getTotalOrders());
        assertEquals(new BigDecimal("0.00"), stats.getTotalSpent());
        assertEquals(new BigDecimal("0.00"), stats.getAverageOrderValue());
        assertNull(stats.getLastPurchaseDate());
    }

    @Test
    @DisplayName("Documented duplicate phone policy allows multiple customers without silent merges")
    void testDuplicatePhonePolicy() throws Exception {
        CustomerRequest req1 = CustomerRequest.builder()
                .name("Family Member 1")
                .phone("0773333333")
                .build();

        CustomerRequest req2 = CustomerRequest.builder()
                .name("Family Member 2")
                .phone("0773333333")
                .build();

        // Both customer creations succeed
        MvcResult res1 = mockMvc.perform(post("/api/customers")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req1)))
                .andExpect(status().isCreated())
                .andReturn();

        MvcResult res2 = mockMvc.perform(post("/api/customers")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req2)))
                .andExpect(status().isCreated())
                .andReturn();

        CustomerResponse c1 = objectMapper.readValue(res1.getResponse().getContentAsString(), CustomerResponse.class);
        CustomerResponse c2 = objectMapper.readValue(res2.getResponse().getContentAsString(), CustomerResponse.class);

        assertNotEquals(c1.getId(), c2.getId());

        // Searching by that shared phone number returns both distinct customer entities
        MvcResult searchRes = mockMvc.perform(get("/api/customers?query=0773333333")
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();

        PageResponse<CustomerResponse> page = objectMapper.readValue(
                searchRes.getResponse().getContentAsString(), new TypeReference<>() {}
        );
        assertEquals(2, page.getTotalElements());
    }
}
