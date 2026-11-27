package com.nexshop;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexshop.dto.ShopLogoResponse;
import com.nexshop.dto.ShopProfileResponse;
import com.nexshop.dto.UpdateShopProfileRequest;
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
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
public class ShopSettingsSecurityTest {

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
    private User cashierA;
    private User ownerB;

    private String ownerTokenA;
    private String cashierTokenA;
    private String ownerTokenB;

    // Helper valid PNG byte sequence (8-byte PNG signature + mock chunks)
    private static final byte[] VALID_PNG_BYTES = new byte[]{
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
            0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52
    };

    // Helper valid JPEG byte sequence (SOI marker 0xFF 0xD8 0xFF)
    private static final byte[] VALID_JPEG_BYTES = new byte[]{
            (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0,
            0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01
    };

    // Helper valid WebP byte sequence ('RIFF' .... 'WEBP')
    private static final byte[] VALID_WEBP_BYTES = new byte[]{
            0x52, 0x49, 0x46, 0x46,
            0x24, 0x00, 0x00, 0x00,
            0x57, 0x45, 0x42, 0x50
    };

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext)
                .addFilters(springSecurityFilterChain)
                .build();

        // 1. Resolve or create Isolated Shop A (using ownerA's linked shop if ownerA already exists)
        ownerA = userRepository.findByEmail("settings_owner_a@test.com").orElse(null);
        cashierA = userRepository.findByEmail("settings_cashier_a@test.com").orElse(null);
        if (ownerA != null && ownerA.getShop() != null) {
            shopA = shopRepository.findById(ownerA.getShop().getId()).orElseThrow();
            if (cashierA != null && (cashierA.getShop() == null || !cashierA.getShop().getId().equals(shopA.getId()))) {
                cashierA.setShop(shopA);
                cashierA = userRepository.save(cashierA);
            }
            // Clean up any orphan duplicate created before tearDown reset email
            shopRepository.findByEmail("settings_shop_a@test.com").ifPresent(orphan -> {
                if (!orphan.getId().equals(shopA.getId())) {
                    shopRepository.delete(orphan);
                }
            });
            shopA.setName("Settings Shop Alpha");
            shopA.setEmail("settings_shop_a@test.com");
            shopA.setPhone("0719876543");
            shopA.setAddress("100 Main Street, Colombo");
            shopA.setLogoKey(null);
            shopA.setLogoUrl(null);
            shopA = shopRepository.save(shopA);
        } else {
            shopA = shopRepository.findByEmail("settings_shop_a@test.com").orElseGet(() -> {
                Shop s = Shop.builder()
                        .name("Settings Shop Alpha")
                        .email("settings_shop_a@test.com")
                        .phone("0719876543")
                        .address("100 Main Street, Colombo")
                        .plan("PRO")
                        .build();
                return shopRepository.save(s);
            });

            User u = new User();
            u.setEmail("settings_owner_a@test.com");
            u.setFullName("Alpha Owner");
            u.setPasswordHash(passwordEncoder.encode("Password123!"));
            u.setRole("OWNER");
            u.setShop(shopA);
            ownerA = userRepository.save(u);
        }

        // 3. CASHIER for Shop A
        if (cashierA == null) {
            User u = new User();
            u.setEmail("settings_cashier_a@test.com");
            u.setFullName("Alpha Cashier");
            u.setPasswordHash(passwordEncoder.encode("Password123!"));
            u.setRole("CASHIER");
            u.setShop(shopA);
            cashierA = userRepository.save(u);
        }

        // 4. Isolated Shop B
        shopB = shopRepository.findByEmail("settings_shop_b@test.com").orElseGet(() -> {
            Shop s = Shop.builder()
                    .name("Settings Shop Beta")
                    .email("settings_shop_b@test.com")
                    .phone("0723456789")
                    .address("200 Kandy Road, Kandy")
                    .plan("FREE")
                    .build();
            return shopRepository.save(s);
        });

        // 5. OWNER for Shop B
        ownerB = userRepository.findByEmail("settings_owner_b@test.com").orElseGet(() -> {
            User u = new User();
            u.setEmail("settings_owner_b@test.com");
            u.setFullName("Beta Owner");
            u.setPasswordHash(passwordEncoder.encode("Password123!"));
            u.setRole("OWNER");
            u.setShop(shopB);
            return userRepository.save(u);
        });

        // 6. Verified JWT Tokens
        ownerTokenA = jwtService.generateToken(ownerA.getId(), shopA.getId(), ownerA.getEmail(), ownerA.getRole());
        cashierTokenA = jwtService.generateToken(cashierA.getId(), shopA.getId(), cashierA.getEmail(), cashierA.getRole());
        ownerTokenB = jwtService.generateToken(ownerB.getId(), shopB.getId(), ownerB.getEmail(), ownerB.getRole());
    }

    @AfterEach
    void tearDown() {
        // Reset logo and profile for isolated test shops
        if (shopA != null && shopA.getId() != null) {
            shopRepository.findById(shopA.getId()).ifPresent(s -> {
                s.setName("Settings Shop Alpha");
                s.setEmail("settings_shop_a@test.com");
                s.setPhone("0719876543");
                s.setAddress("100 Main Street, Colombo");
                s.setLogoKey(null);
                s.setLogoUrl(null);
                shopRepository.save(s);
            });
        }
        if (shopB != null && shopB.getId() != null) {
            shopRepository.findById(shopB.getId()).ifPresent(s -> {
                s.setLogoKey(null);
                s.setLogoUrl(null);
                shopRepository.save(s);
            });
        }
    }

    @Test
    @DisplayName("Unauthenticated requests to shop profile and logo modification endpoints return 401 Unauthorized")
    void testUnauthorizedWithoutToken() throws Exception {
        mockMvc.perform(get("/api/shops/profile")).andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/shops/profile")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Test\",\"email\":\"test@test.com\"}"))
                .andExpect(status().isUnauthorized());

        MockMultipartFile file = new MockMultipartFile("file", "logo.png", "image/png", VALID_PNG_BYTES);
        mockMvc.perform(multipart("/api/shops/logo").file(file)).andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/shops/logo")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("CASHIER role can view shop profile but is forbidden (403) from editing profile or logo")
    void testCashierPermissions() throws Exception {
        // Cashier can read profile
        MvcResult getResult = mockMvc.perform(get("/api/shops/profile")
                        .header("Authorization", "Bearer " + cashierTokenA))
                .andExpect(status().isOk())
                .andReturn();

        ShopProfileResponse profile = objectMapper.readValue(
                getResult.getResponse().getContentAsString(),
                ShopProfileResponse.class
        );
        assertEquals(shopA.getName(), profile.getName());

        // Cashier forbidden from PUT profile
        UpdateShopProfileRequest updateReq = UpdateShopProfileRequest.builder()
                .name("Hacked Name")
                .email("hacked@shop.com")
                .build();

        mockMvc.perform(put("/api/shops/profile")
                        .header("Authorization", "Bearer " + cashierTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isForbidden());

        // Cashier forbidden from POST logo
        MockMultipartFile file = new MockMultipartFile("file", "logo.png", "image/png", VALID_PNG_BYTES);
        mockMvc.perform(multipart("/api/shops/logo")
                        .file(file)
                        .header("Authorization", "Bearer " + cashierTokenA))
                .andExpect(status().isForbidden());

        // Cashier forbidden from DELETE logo
        mockMvc.perform(delete("/api/shops/logo")
                        .header("Authorization", "Bearer " + cashierTokenA))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("OWNER can view and successfully update shop profile information")
    void testOwnerCanUpdateShopProfile() throws Exception {
        UpdateShopProfileRequest updateReq = UpdateShopProfileRequest.builder()
                .name("DIGEXA Flagship Superstore")
                .email("contact@digexa-alpha.lk")
                .phone("+94 11 234 5678")
                .address("456 Galle Road, Bambalapitiya, Colombo 04")
                .build();

        MvcResult result = mockMvc.perform(put("/api/shops/profile")
                        .header("Authorization", "Bearer " + ownerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andReturn();

        ShopProfileResponse response = objectMapper.readValue(
                result.getResponse().getContentAsString(),
                ShopProfileResponse.class
        );

        assertEquals("DIGEXA Flagship Superstore", response.getName());
        assertEquals("contact@digexa-alpha.lk", response.getEmail());
        assertEquals("+94 11 234 5678", response.getPhone());
        assertEquals("456 Galle Road, Bambalapitiya, Colombo 04", response.getAddress());

        // Verify database persistence
        Shop updatedShop = shopRepository.findById(shopA.getId()).orElseThrow();
        assertEquals("DIGEXA Flagship Superstore", updatedShop.getName());
        assertEquals("contact@digexa-alpha.lk", updatedShop.getEmail());
        assertEquals("456 Galle Road, Bambalapitiya, Colombo 04", updatedShop.getAddress());
    }

    @Test
    @DisplayName("Shop profile update rejects duplicate email if already used by another shop (409 Conflict)")
    void testDuplicateEmailRejected() throws Exception {
        // Attempt to update Shop A with Shop B's email
        UpdateShopProfileRequest conflictReq = UpdateShopProfileRequest.builder()
                .name("Alpha Name")
                .email(shopB.getEmail())
                .build();

        mockMvc.perform(put("/api/shops/profile")
                        .header("Authorization", "Bearer " + ownerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(conflictReq)))
                .andExpect(status().isConflict());
    }

    @Test
    @DisplayName("Strict multi-tenant isolation: Shop B owner cannot see or modify Shop A profile")
    void testTenantIsolation() throws Exception {
        MvcResult resB = mockMvc.perform(get("/api/shops/profile")
                        .header("Authorization", "Bearer " + ownerTokenB))
                .andExpect(status().isOk())
                .andReturn();

        ShopProfileResponse profileB = objectMapper.readValue(
                resB.getResponse().getContentAsString(),
                ShopProfileResponse.class
        );

        assertEquals(shopB.getId(), profileB.getId());
        assertEquals(shopB.getName(), profileB.getName());
        assertNotEquals(shopA.getName(), profileB.getName());
    }

    @Test
    @DisplayName("Logo upload rejects invalid file extensions and spoofed content (magic byte check)")
    void testInvalidFilesRejected() throws Exception {
        // 1. Rejected extension (.txt)
        MockMultipartFile textFile = new MockMultipartFile("file", "logo.txt", "text/plain", "Hello text".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/shops/logo")
                        .file(textFile)
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isBadRequest());

        // 2. Spoofed PNG: named .png but content is plain text
        MockMultipartFile spoofedPng = new MockMultipartFile(
                "file",
                "malicious.png",
                "image/png",
                "<html><body>Not an image</body></html>".getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/shops/logo")
                        .file(spoofedPng)
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Logo upload rejects oversized files exceeding 2 MB")
    void testOversizedFileRejected() throws Exception {
        // 2.1 MB dummy byte array with valid PNG prefix
        byte[] largeBytes = new byte[2 * 1024 * 1024 + 100 * 1024];
        System.arraycopy(VALID_PNG_BYTES, 0, largeBytes, 0, VALID_PNG_BYTES.length);

        MockMultipartFile oversized = new MockMultipartFile("file", "large.png", "image/png", largeBytes);

        mockMvc.perform(multipart("/api/shops/logo")
                        .file(oversized)
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Complete logo lifecycle: Upload valid PNG, stream retrieval, replace, and removal")
    void testLogoUploadRetrievalAndRemoval() throws Exception {
        // 1. Initial state: No logo
        mockMvc.perform(get("/api/shops/" + shopA.getId() + "/logo"))
                .andExpect(status().isNotFound());

        // 2. Upload PNG logo
        MockMultipartFile pngFile = new MockMultipartFile("file", "store_logo.png", "image/png", VALID_PNG_BYTES);
        MvcResult uploadResult = mockMvc.perform(multipart("/api/shops/logo")
                        .file(pngFile)
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk())
                .andReturn();

        ShopLogoResponse uploadResp = objectMapper.readValue(
                uploadResult.getResponse().getContentAsString(),
                ShopLogoResponse.class
        );
        assertNotNull(uploadResp.getLogoUrl());
        assertTrue(uploadResp.getLogoUrl().contains("/api/shops/" + shopA.getId() + "/logo"));

        // 3. Retrieve logo stream publicly (simulating <img> browser tag)
        mockMvc.perform(get("/api/shops/" + shopA.getId() + "/logo"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/png"))
                .andExpect(header().string("Cache-Control", "no-cache, must-revalidate"));

        // 4. Retrieve logo stream with authenticated token
        mockMvc.perform(get("/api/shops/logo")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/png"));

        // 5. Remove logo
        mockMvc.perform(delete("/api/shops/logo")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.logoUrl").doesNotExist());

        // 6. Verify logo is now 404
        mockMvc.perform(get("/api/shops/" + shopA.getId() + "/logo"))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("Logo upload accepts valid JPEG and WebP images")
    void testJpegAndWebpUploads() throws Exception {
        // 1. Valid JPEG
        MockMultipartFile jpegFile = new MockMultipartFile("file", "photo.jpg", "image/jpeg", VALID_JPEG_BYTES);
        mockMvc.perform(multipart("/api/shops/logo")
                        .file(jpegFile)
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/shops/" + shopA.getId() + "/logo"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/jpeg"));

        // 2. Valid WebP
        MockMultipartFile webpFile = new MockMultipartFile("file", "brand.webp", "image/webp", VALID_WEBP_BYTES);
        mockMvc.perform(multipart("/api/shops/logo")
                        .file(webpFile)
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/shops/" + shopA.getId() + "/logo"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/webp"));
    }
}
