package com.nexshop;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexshop.dto.ChangePasswordRequest;
import com.nexshop.dto.UpdateUserProfileRequest;
import com.nexshop.dto.UserPhotoResponse;
import com.nexshop.dto.UserProfileResponse;
import com.nexshop.model.Shop;
import com.nexshop.model.User;
import com.nexshop.repository.ShopRepository;
import com.nexshop.repository.UserRepository;
import com.nexshop.service.JwtService;
import com.nexshop.service.storage.FileStorageService;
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
public class UserProfileSecurityTest {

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

    @Autowired
    private FileStorageService fileStorageService;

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

    private static final String INITIAL_PASSWORD = "Password123!";

    private static final byte[] VALID_PNG_BYTES = new byte[]{
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
            0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52
    };

    private static final byte[] VALID_JPEG_BYTES = new byte[]{
            (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0,
            0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01
    };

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

        shopA = shopRepository.findByEmail("profile_shop_a@test.com").orElseGet(() ->
                shopRepository.save(Shop.builder()
                        .name("Profile Test Shop A")
                        .email("profile_shop_a@test.com")
                        .phone("0710000001")
                        .plan("PRO")
                        .build()));

        shopB = shopRepository.findByEmail("profile_shop_b@test.com").orElseGet(() ->
                shopRepository.save(Shop.builder()
                        .name("Profile Test Shop B")
                        .email("profile_shop_b@test.com")
                        .phone("0710000002")
                        .plan("FREE")
                        .build()));

        // Clean any leftover modified email from an interrupted prior run
        userRepository.findByEmail("profile_owner_a_updated@test.com").ifPresent(u -> {
            u.setEmail("profile_owner_a@test.com");
            userRepository.save(u);
        });

        ownerA = upsertTestUser("profile_owner_a@test.com", "Profile Owner Alpha", "OWNER", shopA);
        cashierA = upsertTestUser("profile_cashier_a@test.com", "Profile Cashier Alpha", "CASHIER", shopA);
        ownerB = upsertTestUser("profile_owner_b@test.com", "Profile Owner Beta", "OWNER", shopB);

        ownerTokenA = jwtService.generateToken(ownerA.getId(), shopA.getId(), ownerA.getEmail(), ownerA.getRole());
        cashierTokenA = jwtService.generateToken(cashierA.getId(), shopA.getId(), cashierA.getEmail(), cashierA.getRole());
        ownerTokenB = jwtService.generateToken(ownerB.getId(), shopB.getId(), ownerB.getEmail(), ownerB.getRole());
    }

    private User upsertTestUser(String email, String fullName, String role, Shop shop) {
        User u = userRepository.findByEmail(email).orElseGet(User::new);
        if (u.getProfilePhotoKey() != null) {
            fileStorageService.deleteFile(u.getProfilePhotoKey());
        }
        u.setEmail(email);
        u.setFullName(fullName);
        u.setPasswordHash(passwordEncoder.encode(INITIAL_PASSWORD));
        u.setRole(role);
        u.setShop(shop);
        u.setProfilePhotoKey(null);
        u.setProfilePhotoUrl(null);
        return userRepository.save(u);
    }

    @AfterEach
    void tearDown() {
        resetUser(ownerA, "profile_owner_a@test.com", "Profile Owner Alpha", "OWNER", shopA);
        resetUser(cashierA, "profile_cashier_a@test.com", "Profile Cashier Alpha", "CASHIER", shopA);
        resetUser(ownerB, "profile_owner_b@test.com", "Profile Owner Beta", "OWNER", shopB);
    }

    private void resetUser(User ref, String email, String fullName, String role, Shop shop) {
        if (ref == null || ref.getId() == null) return;
        userRepository.findById(ref.getId()).ifPresent(u -> {
            if (u.getProfilePhotoKey() != null) {
                fileStorageService.deleteFile(u.getProfilePhotoKey());
            }
            u.setEmail(email);
            u.setFullName(fullName);
            u.setPasswordHash(passwordEncoder.encode(INITIAL_PASSWORD));
            u.setRole(role);
            u.setShop(shop);
            u.setProfilePhotoKey(null);
            u.setProfilePhotoUrl(null);
            userRepository.save(u);
        });
    }

    @Test
    @DisplayName("Unauthenticated requests to /api/users/me endpoints return 401 Unauthorized")
    void testUnauthorizedRequestsRejected() throws Exception {
        mockMvc.perform(get("/api/users/me")).andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/users/me")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Anon\",\"email\":\"anon@test.com\"}"))
                .andExpect(status().isUnauthorized());

        MockMultipartFile file = new MockMultipartFile("file", "avatar.png", "image/png", VALID_PNG_BYTES);
        mockMvc.perform(multipart("/api/users/me/photo").file(file)).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/users/me/photo")).andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/users/me/photo")).andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/users/me/password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"a\",\"newPassword\":\"NewPass123!\",\"confirmPassword\":\"NewPass123!\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Authenticated OWNER and CASHIER retrieve only their own profile without exposing passwordHash")
    void testAuthenticatedProfileRetrieval() throws Exception {
        MvcResult ownerRes = mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk())
                .andReturn();

        String ownerJson = ownerRes.getResponse().getContentAsString();
        assertFalse(ownerJson.contains("passwordHash"));
        assertFalse(ownerJson.contains("profilePhotoKey"));

        UserProfileResponse ownerProfile = objectMapper.readValue(ownerJson, UserProfileResponse.class);
        assertEquals(ownerA.getId(), ownerProfile.getId());
        assertEquals("Profile Owner Alpha", ownerProfile.getFullName());
        assertEquals("profile_owner_a@test.com", ownerProfile.getEmail());
        assertEquals("OWNER", ownerProfile.getRole());
        assertFalse(ownerProfile.isHasProfilePhoto());
        assertNull(ownerProfile.getProfilePhotoUrl());
        assertNotNull(ownerProfile.getCreatedAt());

        MvcResult cashierRes = mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + cashierTokenA))
                .andExpect(status().isOk())
                .andReturn();

        UserProfileResponse cashierProfile = objectMapper.readValue(
                cashierRes.getResponse().getContentAsString(),
                UserProfileResponse.class
        );
        assertEquals(cashierA.getId(), cashierProfile.getId());
        assertEquals("CASHIER", cashierProfile.getRole());
    }

    @Test
    @DisplayName("Profile update updates name/email, returns refreshed JWT on email change, and prevents role/tenant tampering")
    void testProfileUpdateAndTamperProtection() throws Exception {
        // Attempt to inject role=OWNER, shopId=shopB.id, and id=ownerA.id as cashierA
        String maliciousPayload = String.format(
                "{\"id\":%d,\"shopId\":%d,\"role\":\"OWNER\",\"fullName\":\"Updated Cashier\",\"email\":\"profile_cashier_a@test.com\"}",
                ownerA.getId(), shopB.getId()
        );

        MvcResult cashierUpdateRes = mockMvc.perform(put("/api/users/me")
                        .header("Authorization", "Bearer " + cashierTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(maliciousPayload))
                .andExpect(status().isOk())
                .andReturn();

        UserProfileResponse updatedCashier = objectMapper.readValue(
                cashierUpdateRes.getResponse().getContentAsString(),
                UserProfileResponse.class
        );
        assertEquals(cashierA.getId(), updatedCashier.getId());
        assertEquals("Updated Cashier", updatedCashier.getFullName());
        assertEquals("CASHIER", updatedCashier.getRole());
        assertEquals(shopA.getId(), updatedCashier.getShopId());

        // Owner A updates email -> must receive refreshed accessToken
        UpdateUserProfileRequest emailChangeReq = UpdateUserProfileRequest.builder()
                .fullName("Owner Alpha Renamed")
                .email("profile_owner_a_updated@test.com")
                .build();

        MvcResult ownerUpdateRes = mockMvc.perform(put("/api/users/me")
                        .header("Authorization", "Bearer " + ownerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(emailChangeReq)))
                .andExpect(status().isOk())
                .andReturn();

        UserProfileResponse updatedOwner = objectMapper.readValue(
                ownerUpdateRes.getResponse().getContentAsString(),
                UserProfileResponse.class
        );
        assertEquals("Owner Alpha Renamed", updatedOwner.getFullName());
        assertEquals("profile_owner_a_updated@test.com", updatedOwner.getEmail());
        assertNotNull(updatedOwner.getAccessToken());

        // Old token is rejected because email claim no longer matches DB
        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isUnauthorized());

        // Refreshed token succeeds seamlessly
        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + updatedOwner.getAccessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("profile_owner_a_updated@test.com"));
    }

    @Test
    @DisplayName("Profile update rejects duplicate email already used by another account (409 Conflict)")
    void testDuplicateEmailRejected() throws Exception {
        UpdateUserProfileRequest conflictReq = UpdateUserProfileRequest.builder()
                .fullName("Cashier Trying Owner Email")
                .email(ownerB.getEmail())
                .build();

        mockMvc.perform(put("/api/users/me")
                        .header("Authorization", "Bearer " + cashierTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(conflictReq)))
                .andExpect(status().isConflict());
    }

    @Test
    @DisplayName("Profile photo upload validates extension, magic bytes, and 2 MB size limit")
    void testPhotoValidationRejectsInvalidAndOversizedFiles() throws Exception {
        // 1. Invalid extension
        MockMultipartFile textFile = new MockMultipartFile(
                "file", "notes.txt", "text/plain", "not an image".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/users/me/photo")
                        .file(textFile)
                        .header("Authorization", "Bearer " + cashierTokenA))
                .andExpect(status().isBadRequest());

        // 2. Spoofed PNG (valid extension, invalid magic bytes)
        MockMultipartFile spoofedPng = new MockMultipartFile(
                "file", "fake.png", "image/png", "<script>alert(1)</script>".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/users/me/photo")
                        .file(spoofedPng)
                        .header("Authorization", "Bearer " + cashierTokenA))
                .andExpect(status().isBadRequest());

        // 3. Oversized file (> 2 MB)
        byte[] oversized = new byte[2 * 1024 * 1024 + 50 * 1024];
        System.arraycopy(VALID_PNG_BYTES, 0, oversized, 0, VALID_PNG_BYTES.length);
        MockMultipartFile bigPng = new MockMultipartFile("file", "big.png", "image/png", oversized);
        mockMvc.perform(multipart("/api/users/me/photo")
                        .file(bigPng)
                        .header("Authorization", "Bearer " + cashierTokenA))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Profile photo lifecycle: upload PNG/JPEG/WebP, retrieve own photo, prevent cross-user access, delete photo")
    void testPhotoUploadRetrievalCrossUserIsolationAndDeletion() throws Exception {
        // 1. Upload PNG as ownerA
        MockMultipartFile png = new MockMultipartFile("file", "me.png", "image/png", VALID_PNG_BYTES);
        MvcResult uploadRes = mockMvc.perform(multipart("/api/users/me/photo")
                        .file(png)
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk())
                .andReturn();

        UserPhotoResponse photoResp = objectMapper.readValue(
                uploadRes.getResponse().getContentAsString(),
                UserPhotoResponse.class
        );
        assertTrue(photoResp.isHasProfilePhoto());
        assertNotNull(photoResp.getProfilePhotoUrl());
        assertTrue(photoResp.getProfilePhotoUrl().startsWith("/api/users/me/photo"));

        // 2. ownerA retrieves own photo
        mockMvc.perform(get("/api/users/me/photo")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/png"))
                .andExpect(header().string("Cache-Control", "no-cache, must-revalidate"));

        // 3. Cross-user isolation: cashierA and ownerB have NO photo and cannot see or delete ownerA's photo
        mockMvc.perform(get("/api/users/me/photo")
                        .header("Authorization", "Bearer " + cashierTokenA))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/users/me/photo")
                        .header("Authorization", "Bearer " + ownerTokenB))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/users/me/photo")
                        .header("Authorization", "Bearer " + ownerTokenB))
                .andExpect(status().isOk());

        // ownerA's photo is still intact
        mockMvc.perform(get("/api/users/me/photo")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk());

        // 4. Replace with JPEG and WebP
        MockMultipartFile jpeg = new MockMultipartFile("file", "me.jpg", "image/jpeg", VALID_JPEG_BYTES);
        mockMvc.perform(multipart("/api/users/me/photo")
                        .file(jpeg)
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/users/me/photo")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/jpeg"));

        MockMultipartFile webp = new MockMultipartFile("file", "me.webp", "image/webp", VALID_WEBP_BYTES);
        mockMvc.perform(multipart("/api/users/me/photo")
                        .file(webp)
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/users/me/photo")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/webp"));

        // 5. Delete own photo
        mockMvc.perform(delete("/api/users/me/photo")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasProfilePhoto").value(false))
                .andExpect(jsonPath("$.profilePhotoUrl").doesNotExist());

        mockMvc.perform(get("/api/users/me/photo")
                        .header("Authorization", "Bearer " + ownerTokenA))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("Change password validates current password, strength, confirmation match, and updates hash")
    void testChangePasswordValidationAndSuccess() throws Exception {
        // 1. Incorrect current password -> 400
        ChangePasswordRequest wrongCurrent = ChangePasswordRequest.builder()
                .currentPassword("WrongPass999!")
                .newPassword("StrongNew123!")
                .confirmPassword("StrongNew123!")
                .build();
        mockMvc.perform(put("/api/users/me/password")
                        .header("Authorization", "Bearer " + cashierTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(wrongCurrent)))
                .andExpect(status().isBadRequest());

        // 2. Mismatched confirm password -> 400
        ChangePasswordRequest mismatch = ChangePasswordRequest.builder()
                .currentPassword(INITIAL_PASSWORD)
                .newPassword("StrongNew123!")
                .confirmPassword("DifferentPass123!")
                .build();
        mockMvc.perform(put("/api/users/me/password")
                        .header("Authorization", "Bearer " + cashierTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(mismatch)))
                .andExpect(status().isBadRequest());

        // 3. Weak new password (missing uppercase/digit) -> 400
        ChangePasswordRequest weak = ChangePasswordRequest.builder()
                .currentPassword(INITIAL_PASSWORD)
                .newPassword("weakpassword")
                .confirmPassword("weakpassword")
                .build();
        mockMvc.perform(put("/api/users/me/password")
                        .header("Authorization", "Bearer " + cashierTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(weak)))
                .andExpect(status().isBadRequest());

        // 4. Successful password change
        ChangePasswordRequest valid = ChangePasswordRequest.builder()
                .currentPassword(INITIAL_PASSWORD)
                .newPassword("StrongNew123!")
                .confirmPassword("StrongNew123!")
                .build();
        MvcResult successRes = mockMvc.perform(put("/api/users/me/password")
                        .header("Authorization", "Bearer " + cashierTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(valid)))
                .andExpect(status().isOk())
                .andReturn();

        String body = successRes.getResponse().getContentAsString();
        assertFalse(body.contains("StrongNew123!"));
        assertFalse(body.contains(INITIAL_PASSWORD));

        // Verify database hash updated to new password and no longer matches old password
        User reloaded = userRepository.findById(cashierA.getId()).orElseThrow();
        assertTrue(passwordEncoder.matches("StrongNew123!", reloaded.getPasswordHash()));
        assertFalse(passwordEncoder.matches(INITIAL_PASSWORD, reloaded.getPasswordHash()));

        // Verify login endpoint succeeds with new password and rejects old password
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"profile_cashier_a@test.com\",\"password\":\"StrongNew123!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"profile_cashier_a@test.com\",\"password\":\"" + INITIAL_PASSWORD + "\"}"))
                .andExpect(status().isUnauthorized());
    }
}

