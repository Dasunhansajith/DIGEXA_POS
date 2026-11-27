package com.nexshop.service;

import com.nexshop.dto.ChangePasswordRequest;
import com.nexshop.dto.UpdateUserProfileRequest;
import com.nexshop.dto.UserPhotoResponse;
import com.nexshop.dto.UserProfileResponse;
import com.nexshop.model.User;
import com.nexshop.repository.UserRepository;
import com.nexshop.service.storage.FileStorageService;
import com.nexshop.service.storage.ImageValidationHelper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Service
@Transactional
@Slf4j
public class UserProfileService {

    private static final String USER_PHOTOS_SUBDIR = "user-photos";

    private final UserRepository userRepository;
    private final FileStorageService fileStorageService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Autowired
    public UserProfileService(
            UserRepository userRepository,
            FileStorageService fileStorageService,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {
        this.userRepository = userRepository;
        this.fileStorageService = fileStorageService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    /**
     * Retrieve the authenticated user's profile.
     */
    @Transactional(readOnly = true)
    public UserProfileResponse getMyProfile(Long userId) {
        User user = findUserById(userId);
        return UserProfileResponse.fromEntity(user);
    }

    /**
     * Update the authenticated user's fullName and email only.
     * Prevents role or shop/tenant changes. Issues a refreshed JWT if email changed
     * so the active session remains valid under email-claim verification.
     */
    public UserProfileResponse updateMyProfile(Long userId, UpdateUserProfileRequest request) {
        User user = findUserById(userId);

        String trimmedName = request.getFullName().trim();
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        if (userRepository.existsByEmailAndIdNot(normalizedEmail, userId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email address is already in use by another account");
        }

        boolean emailChanged = !normalizedEmail.equalsIgnoreCase(user.getEmail());

        user.setFullName(trimmedName);
        user.setEmail(normalizedEmail);

        User savedUser = userRepository.save(user);
        log.info("Updated profile for userId: {}", userId);

        UserProfileResponse response = UserProfileResponse.fromEntity(savedUser);
        if (emailChanged) {
            Long shopId = savedUser.getShop() != null ? savedUser.getShop().getId() : null;
            String refreshedToken = jwtService.generateToken(
                    savedUser.getId(), shopId, savedUser.getEmail(), savedUser.getRole());
            response.setAccessToken(refreshedToken);
            response.setTokenType("Bearer");
        }
        return response;
    }

    /**
     * Upload or replace the authenticated user's profile photo.
     * Validates PNG, JPEG, or WebP content up to 2 MB and stores under user-photos/.
     */
    public UserPhotoResponse uploadMyPhoto(Long userId, MultipartFile file) {
        User user = findUserById(userId);

        String extension = ImageValidationHelper.validateAndDetectImageExtension(file);

        // Clean up existing photo before replacing
        if (user.getProfilePhotoKey() != null && !user.getProfilePhotoKey().isBlank()) {
            fileStorageService.deleteFile(user.getProfilePhotoKey());
        }

        String fileName = "user_" + userId + "_" + UUID.randomUUID().toString().replace("-", "") + extension;
        String photoKey = fileStorageService.storeFile(file, USER_PHOTOS_SUBDIR, fileName);

        String webUrl = "/api/users/me/photo";
        user.setProfilePhotoKey(photoKey);
        user.setProfilePhotoUrl(webUrl);
        userRepository.save(user);

        log.info("Uploaded profile photo for userId: {}, key: {}", userId, photoKey);
        return UserPhotoResponse.builder()
                .message("Profile photo uploaded successfully")
                .profilePhotoUrl(webUrl + "?v=" + System.currentTimeMillis())
                .hasProfilePhoto(true)
                .build();
    }

    /**
     * Delete the authenticated user's profile photo safely.
     */
    public UserPhotoResponse removeMyPhoto(Long userId) {
        User user = findUserById(userId);

        if (user.getProfilePhotoKey() != null && !user.getProfilePhotoKey().isBlank()) {
            fileStorageService.deleteFile(user.getProfilePhotoKey());
            user.setProfilePhotoKey(null);
            user.setProfilePhotoUrl(null);
            userRepository.save(user);
            log.info("Removed profile photo for userId: {}", userId);
        }

        return UserPhotoResponse.builder()
                .message("Profile photo removed successfully")
                .profilePhotoUrl(null)
                .hasProfilePhoto(false)
                .build();
    }

    /**
     * Stream the authenticated user's own profile photo.
     */
    @Transactional(readOnly = true)
    public PhotoResourceResult getMyPhotoResource(Long userId) {
        User user = findUserById(userId);

        if (user.getProfilePhotoKey() == null || user.getProfilePhotoKey().isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No profile photo found for authenticated user");
        }

        Resource resource = fileStorageService.loadFileAsResource(user.getProfilePhotoKey());
        MediaType mediaType = ImageValidationHelper.detectMediaType(user.getProfilePhotoKey());
        return new PhotoResourceResult(resource, mediaType);
    }

    /**
     * Change the authenticated user's password after verifying current password and strength rules.
     * Note: Existing stateless JWT sessions remain valid until their 1-hour expiration unless revoked.
     */
    public void changePassword(Long userId, ChangePasswordRequest request) {
        User user = findUserById(userId);

        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is incorrect");
        }

        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New password and confirm password do not match");
        }

        PasswordPolicyHelper.validatePasswordStrength(request.getNewPassword());

        if (passwordEncoder.matches(request.getNewPassword(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New password must be different from your current password");
        }

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        user.setMustChangePassword(Boolean.FALSE);
        userRepository.save(user);
        log.info("Password updated for userId: {}", userId);
    }

    public record PhotoResourceResult(Resource resource, MediaType mediaType) {}

    private User findUserById(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Authenticated user not found"));
    }
}

