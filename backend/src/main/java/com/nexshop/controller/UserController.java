package com.nexshop.controller;

import com.nexshop.dto.ChangePasswordRequest;
import com.nexshop.dto.UpdateUserProfileRequest;
import com.nexshop.dto.UserPhotoResponse;
import com.nexshop.dto.UserProfileResponse;
import com.nexshop.model.User;
import com.nexshop.service.UserProfileService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping({"/api/users", "/api/users/"})
public class UserController {

    private final UserProfileService userProfileService;

    @Autowired
    public UserController(UserProfileService userProfileService) {
        this.userProfileService = userProfileService;
    }

    /**
     * Derive the authenticated user exclusively from the verified server-side security context.
     * Never trust userId or shopId from client request parameters or bodies.
     */
    private User getAuthenticatedUser(Authentication authentication) {
        if (authentication == null) {
            authentication = SecurityContextHolder.getContext().getAuthentication();
        }
        if (authentication == null || !(authentication.getPrincipal() instanceof User user)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User is not authenticated");
        }
        if (user.getId() == null || user.getShop() == null || user.getShop().getId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Authenticated user is not associated with a valid shop");
        }
        return user;
    }

    /**
     * GET /api/users/me
     * Retrieve the authenticated user's own profile (OWNER or CASHIER).
     */
    @GetMapping({"/me", "/me/"})
    public ResponseEntity<UserProfileResponse> getMyProfile(Authentication authentication) {
        User user = getAuthenticatedUser(authentication);
        return ResponseEntity.ok(userProfileService.getMyProfile(user.getId()));
    }

    /**
     * PUT /api/users/me
     * Update the authenticated user's fullName and email only.
     */
    @PutMapping({"/me", "/me/"})
    public ResponseEntity<UserProfileResponse> updateMyProfile(
            @Valid @RequestBody UpdateUserProfileRequest request,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);
        return ResponseEntity.ok(userProfileService.updateMyProfile(user.getId(), request));
    }

    /**
     * POST /api/users/me/photo
     * Upload or replace the authenticated user's profile photo (PNG, JPEG, WebP <= 2 MB).
     */
    @PostMapping(value = {"/me/photo", "/me/photo/"}, consumes = "multipart/form-data")
    public ResponseEntity<UserPhotoResponse> uploadMyPhoto(
            @RequestParam("file") MultipartFile file,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);
        return ResponseEntity.ok(userProfileService.uploadMyPhoto(user.getId(), file));
    }

    /**
     * DELETE /api/users/me/photo
     * Remove the authenticated user's profile photo.
     */
    @DeleteMapping({"/me/photo", "/me/photo/"})
    public ResponseEntity<UserPhotoResponse> removeMyPhoto(Authentication authentication) {
        User user = getAuthenticatedUser(authentication);
        return ResponseEntity.ok(userProfileService.removeMyPhoto(user.getId()));
    }

    /**
     * GET /api/users/me/photo
     * Stream only the authenticated user's own profile photo.
     */
    @GetMapping({"/me/photo", "/me/photo/"})
    public ResponseEntity<Resource> getMyPhoto(Authentication authentication) {
        User user = getAuthenticatedUser(authentication);
        UserProfileService.PhotoResourceResult result = userProfileService.getMyPhotoResource(user.getId());
        return ResponseEntity.ok()
                .contentType(result.mediaType())
                .header(HttpHeaders.CACHE_CONTROL, "no-cache, must-revalidate")
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .body(result.resource());
    }

    /**
     * PUT /api/users/me/password
     * Change the authenticated user's own password.
     */
    @PutMapping({"/me/password", "/me/password/"})
    public ResponseEntity<Map<String, String>> changeMyPassword(
            @Valid @RequestBody ChangePasswordRequest request,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);
        userProfileService.changePassword(user.getId(), request);
        return ResponseEntity.ok(Map.of("message", "Password updated successfully"));
    }
}

