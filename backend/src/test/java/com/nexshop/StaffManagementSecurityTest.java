package com.nexshop;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexshop.dto.ChangePasswordRequest;
import com.nexshop.dto.CreateStaffRequest;
import com.nexshop.dto.ResetStaffPasswordRequest;
import com.nexshop.dto.StaffMemberResponse;
import com.nexshop.dto.UpdateStaffRequest;
import com.nexshop.dto.UpdateStaffStatusRequest;
import com.nexshop.model.Shop;
import com.nexshop.model.User;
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
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
public class StaffManagementSecurityTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private Filter springSecurityFilterChain;

    @Autowired
    private ShopRepository shopRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();

    private MockMvc mockMvc;

    private Shop shopA;
    private Shop shopB;
    private User ownerA;
    private User ownerB;

    private String ownerTokenA;
    private String ownerTokenB;

    private static final String INITIAL_PASSWORD = "Password123!";

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext)
                .addFilters(springSecurityFilterChain)
                .build();

        shopA = shopRepository.findByEmail("mgmt_shop_a@test.com").orElseGet(() ->
                shopRepository.save(Shop.builder()
                        .name("Staff Mgmt Shop Alpha")
                        .email("mgmt_shop_a@test.com")
                        .phone("0710001111")
                        .plan("PRO")
                        .build()));

        shopB = shopRepository.findByEmail("mgmt_shop_b@test.com").orElseGet(() ->
                shopRepository.save(Shop.builder()
                        .name("Staff Mgmt Shop Beta")
                        .email("mgmt_shop_b@test.com")
                        .phone("0720002222")
                        .plan("FREE")
                        .build()));

        ownerA = upsertOwner("mgmt_owner_a@test.com", "Mgmt Owner Alpha", shopA);
        ownerB = upsertOwner("mgmt_owner_b@test.com", "Mgmt Owner Beta", shopB);

        cleanTestCashiers();

        ownerTokenA = jwtService.generateToken(ownerA.getId(), shopA.getId(), ownerA.getEmail(), ownerA.getRole());
        ownerTokenB = jwtService.generateToken(ownerB.getId(), shopB.getId(), ownerB.getEmail(), ownerB.getRole());
    }

    private User upsertOwner(String email, String fullName, Shop shop) {
        User u = userRepository.findByEmail(email).orElseGet(User::new);
        u.setEmail(email);
        u.setFullName(fullName);
        u.setPasswordHash(passwordEncoder.encode(INITIAL_PASSWORD));
        u.setRole("OWNER");
        u.setStatus("ACTIVE");
        u.setActive(Boolean.TRUE);
        u.setMustChangePassword(Boolean.FALSE);
        u.setShop(shop);
        return userRepository.save(u);
    }

    @AfterEach
    void tearDown() {
        cleanTestCashiers();
    }

    private void cleanTestCashiers() {
        if (shopA != null && shopA.getId() != null) {
            userRepository.deleteAll(
                    userRepository.findByShop_IdAndRoleIgnoreCaseOrderByCreatedAtDesc(shopA.getId(), "CASHIER"));
        }
        if (shopB != null && shopB.getId() != null) {
            userRepository.deleteAll(
                    userRepository.findByShop_IdAndRoleIgnoreCaseOrderByCreatedAtDesc(shopB.getId(), "CASHIER"));
        }
    }

    private StaffMemberResponse createCashierViaApi(String ownerToken, String fullName, String email, String password) throws Exception {
        CreateStaffRequest req = CreateStaffRequest.builder()
                .fullName(fullName)
                .email(email)
                .password(password)
                .build();

        MvcResult res = mockMvc.perform(post("/api/staff")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        return objectMapper.readValue(res.getResponse().getContentAsString(), StaffMemberResponse.class);
    }

    @Test
    @DisplayName("Unauthenticated requests to /api/staff endpoints return 401 Unauthorized")
    void testUnauthorizedRejected() throws Exception {
        mockMvc.perform(get("/api/staff")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/staff")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"C\",\"email\":\"c@t.com\",\"password\":\"Password123!\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/staff/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"C\",\"email\":\"c@t.com\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(patch("/api/staff/1/status")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/staff/1/password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newPassword\":\"Password123!\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("OWNER creates CASHIER, ignores injected role/shopId, and lists only own shop cashiers without passwordHash")
    void testOwnerCreatesAndListsCashiers() throws Exception {
        // Attempt to inject role=OWNER and shopId=shopB.getId() in create payload
        String payload = String.format(
                "{\"fullName\":\"Kasun Perera\",\"email\":\"mgmt_cashier_1@test.com\",\"password\":\"Cashier123!\",\"role\":\"OWNER\",\"shopId\":%d}",
                shopB.getId()
        );

        MvcResult createRes = mockMvc.perform(post("/api/staff")
                        .header("Authorization", "Bearer " + ownerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn();

        String createJson = createRes.getResponse().getContentAsString();
        assertFalse(createJson.contains("passwordHash"));
        assertFalse(createJson.contains("Cashier123!"));

        StaffMemberResponse created = objectMapper.readValue(createJson, StaffMemberResponse.class);
        assertEquals("Kasun Perera", created.getFullName());
        assertEquals("mgmt_cashier_1@test.com", created.getEmail());
        assertEquals("CASHIER", created.getRole());
        assertTrue(created.isActive());
        assertEquals("ACTIVE", created.getStatus());

        // Create a cashier in Shop B as well
        createCashierViaApi(ownerTokenB, "Beta Cashier", "mgmt_cashier_b1@test.com", "Cashier123!");

        // Shop A OWNER lists staff -> sees only Kasun (not Owner A, not Beta Cashier)
        MvcResult listRes = mockMvc.perform(get("/api/staff")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk())
                .andReturn();

        List<StaffMemberResponse> staffA = objectMapper.readValue(
                listRes.getResponse().getContentAsString(),
                new TypeReference<List<StaffMemberResponse>>() {}
        );
        assertEquals(1, staffA.size());
        assertEquals("mgmt_cashier_1@test.com", staffA.get(0).getEmail());
    }

    @Test
    @DisplayName("OWNER updates same-shop CASHIER name and email while preserving role and shop")
    void testOwnerUpdatesCashier() throws Exception {
        StaffMemberResponse cashier = createCashierViaApi(
                ownerTokenA, "Original Name", "mgmt_cashier_edit@test.com", "Cashier123!");

        UpdateStaffRequest updateReq = UpdateStaffRequest.builder()
                .fullName("Updated Cashier Name")
                .email("mgmt_cashier_edited@test.com")
                .build();

        MvcResult res = mockMvc.perform(put("/api/staff/" + cashier.getId())
                        .header("Authorization", "Bearer " + ownerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andReturn();

        StaffMemberResponse updated = objectMapper.readValue(res.getResponse().getContentAsString(), StaffMemberResponse.class);
        assertEquals("Updated Cashier Name", updated.getFullName());
        assertEquals("mgmt_cashier_edited@test.com", updated.getEmail());
        assertEquals("CASHIER", updated.getRole());
    }

    @Test
    @DisplayName("Deactivating CASHIER blocks both new login and existing JWT tokens; reactivating restores access")
    void testActivateDeactivateCashierAndJwtRevocation() throws Exception {
        StaffMemberResponse cashier = createCashierViaApi(
                ownerTokenA, "Active Cashier", "mgmt_cashier_toggle@test.com", "Cashier123!");

        // 1. Cashier logs in and gets valid JWT
        MvcResult loginRes = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"mgmt_cashier_toggle@test.com\",\"password\":\"Cashier123!\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String cashierJwt = objectMapper.readTree(loginRes.getResponse().getContentAsString())
                .get("accessToken").asText();

        // Confirm old JWT currently works on protected APIs
        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + cashierJwt))
                .andExpect(status().isOk());

        // 2. OWNER deactivates cashier
        mockMvc.perform(patch("/api/staff/" + cashier.getId() + "/status")
                        .header("Authorization", "Bearer " + ownerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateStaffStatusRequest(false))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false))
                .andExpect(jsonPath("$.status").value("INACTIVE"));

        // 3. Disabled cashier CANNOT log in
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"mgmt_cashier_toggle@test.com\",\"password\":\"Cashier123!\"}"))
                .andExpect(status().isForbidden());

        // 4. Disabled cashier CANNOT use previously issued valid JWT token
        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + cashierJwt))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/products")
                        .header("Authorization", "Bearer " + cashierJwt))
                .andExpect(status().isUnauthorized());

        // 5. OWNER reactivates cashier -> login works again
        mockMvc.perform(patch("/api/staff/" + cashier.getId() + "/status")
                        .header("Authorization", "Bearer " + ownerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateStaffStatusRequest(true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"mgmt_cashier_toggle@test.com\",\"password\":\"Cashier123!\"}"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("OWNER resets CASHIER password securely with mustChangePassword flag and strength validation")
    void testOwnerResetsCashierPassword() throws Exception {
        StaffMemberResponse cashier = createCashierViaApi(
                ownerTokenA, "Pwd Reset Cashier", "mgmt_cashier_pwd@test.com", "InitialPass123!");

        // Weak password rejected
        mockMvc.perform(put("/api/staff/" + cashier.getId() + "/password")
                        .header("Authorization", "Bearer " + ownerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ResetStaffPasswordRequest("weak"))))
                .andExpect(status().isBadRequest());

        // Valid reset succeeds without leaking password
        MvcResult resetRes = mockMvc.perform(put("/api/staff/" + cashier.getId() + "/password")
                        .header("Authorization", "Bearer " + ownerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ResetStaffPasswordRequest("TempReset123!"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword").value(true))
                .andReturn();

        assertFalse(resetRes.getResponse().getContentAsString().contains("TempReset123!"));

        // Old password fails; temporary password logs in with mustChangePassword=true
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"mgmt_cashier_pwd@test.com\",\"password\":\"InitialPass123!\"}"))
                .andExpect(status().isUnauthorized());

        MvcResult loginRes = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"mgmt_cashier_pwd@test.com\",\"password\":\"TempReset123!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword").value(true))
                .andReturn();

        String cashierToken = objectMapper.readTree(loginRes.getResponse().getContentAsString())
                .get("accessToken").asText();

        // Cashier changes own password -> mustChangePassword clears to false
        mockMvc.perform(put("/api/users/me/password")
                        .header("Authorization", "Bearer " + cashierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                ChangePasswordRequest.builder()
                                        .currentPassword("TempReset123!")
                                        .newPassword("Permanent123!")
                                        .confirmPassword("Permanent123!")
                                        .build())))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + cashierToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword").value(false));
    }

    @Test
    @DisplayName("CASHIER receives 403 Forbidden on all /api/staff endpoints")
    void testCashierForbiddenOnStaffApis() throws Exception {
        StaffMemberResponse cashier = createCashierViaApi(
                ownerTokenA, "Blocked Cashier", "mgmt_cashier_403@test.com", "Cashier123!");
        String cashierToken = jwtService.generateToken(
                cashier.getId(), shopA.getId(), cashier.getEmail(), cashier.getRole());

        mockMvc.perform(get("/api/staff")
                        .header("Authorization", "Bearer " + cashierToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/staff")
                        .header("Authorization", "Bearer " + cashierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"X\",\"email\":\"x@test.com\",\"password\":\"Cashier123!\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/staff/" + cashier.getId())
                        .header("Authorization", "Bearer " + cashierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"X\",\"email\":\"mgmt_cashier_403@test.com\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/staff/" + cashier.getId() + "/status")
                        .header("Authorization", "Bearer " + cashierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/staff/" + cashier.getId() + "/password")
                        .header("Authorization", "Bearer " + cashierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newPassword\":\"Cashier123!\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Cross-shop access is rejected, duplicate emails are rejected, and OWNER accounts cannot be managed as staff")
    void testCrossShopDuplicateEmailAndOwnerProtection() throws Exception {
        StaffMemberResponse cashierA = createCashierViaApi(
                ownerTokenA, "Alpha Cashier", "mgmt_cashier_iso@test.com", "Cashier123!");

        // 1. Cross-shop access: Shop B OWNER cannot update, toggle, or reset Shop A's cashier
        mockMvc.perform(put("/api/staff/" + cashierA.getId())
                        .header("Authorization", "Bearer " + ownerTokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Cross Hack\",\"email\":\"cross@test.com\"}"))
                .andExpect(status().isNotFound());

        mockMvc.perform(patch("/api/staff/" + cashierA.getId() + "/status")
                        .header("Authorization", "Bearer " + ownerTokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isNotFound());

        mockMvc.perform(put("/api/staff/" + cashierA.getId() + "/password")
                        .header("Authorization", "Bearer " + ownerTokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newPassword\":\"Hacked123!\"}"))
                .andExpect(status().isNotFound());

        // 2. Duplicate email rejected (409 Conflict)
        CreateStaffRequest dupCreate = CreateStaffRequest.builder()
                .fullName("Dup User")
                .email(ownerB.getEmail())
                .password("Cashier123!")
                .build();
        mockMvc.perform(post("/api/staff")
                        .header("Authorization", "Bearer " + ownerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dupCreate)))
                .andExpect(status().isConflict());

        // 3. OWNER account cannot be modified, deactivated, or password-reset via staff APIs
        mockMvc.perform(put("/api/staff/" + ownerA.getId())
                        .header("Authorization", "Bearer " + ownerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Owner Hack\",\"email\":\"mgmt_owner_a@test.com\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/staff/" + ownerA.getId() + "/status")
                        .header("Authorization", "Bearer " + ownerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/staff/" + ownerA.getId() + "/password")
                        .header("Authorization", "Bearer " + ownerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newPassword\":\"OwnerReset123!\"}"))
                .andExpect(status().isForbidden());
    }
}

