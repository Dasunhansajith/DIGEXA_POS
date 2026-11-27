package com.nexshop.controller;

import com.nexshop.dto.ShopLogoResponse;
import com.nexshop.dto.ShopProfileResponse;
import com.nexshop.dto.UpdateShopProfileRequest;
import com.nexshop.model.User;
import com.nexshop.service.ShopService;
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

@RestController
@RequestMapping({"/api/shops", "/api/shops/"})
public class ShopController {

    private final ShopService shopService;

    @Autowired
    public ShopController(ShopService shopService) {
        this.shopService = shopService;
    }

    /**
     * Derive the authenticated user principal exclusively from the verified server-side
     * security context. Never trust or accept a shopId from client parameters.
     */
    private User getAuthenticatedUser(Authentication authentication) {
        if (authentication == null) {
            authentication = SecurityContextHolder.getContext().getAuthentication();
        }
        if (authentication == null || !(authentication.getPrincipal() instanceof User user)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User is not authenticated");
        }
        if (user.getShop() == null || user.getShop().getId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Authenticated user is not associated with any shop");
        }
        return user;
    }

    /**
     * Enforce OWNER role for modifying shop profile and logo.
     */
    private void requireOwnerRole(User user) {
        if (user.getRole() == null || !"OWNER".equalsIgnoreCase(user.getRole().trim())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: Shop settings modification requires OWNER role");
        }
    }

    /**
     * GET /api/shops/profile
     * Accessible by authenticated shop staff.
     */
    @GetMapping({"/profile", "/profile/"})
    public ResponseEntity<ShopProfileResponse> getShopProfile(Authentication authentication) {
        User user = getAuthenticatedUser(authentication);
        ShopProfileResponse response = shopService.getShopProfile(user.getShop().getId());
        return ResponseEntity.ok(response);
    }

    /**
     * PUT /api/shops/profile
     * Requires OWNER role.
     */
    @PutMapping({"/profile", "/profile/"})
    public ResponseEntity<ShopProfileResponse> updateShopProfile(
            @Valid @RequestBody UpdateShopProfileRequest request,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);
        requireOwnerRole(user);

        ShopProfileResponse response = shopService.updateShopProfile(user.getShop().getId(), request);
        return ResponseEntity.ok(response);
    }

    /**
     * POST /api/shops/logo
     * Requires OWNER role.
     */
    @PostMapping(value = {"/logo", "/logo/"}, consumes = "multipart/form-data")
    public ResponseEntity<ShopLogoResponse> uploadLogo(
            @RequestParam("file") MultipartFile file,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);
        requireOwnerRole(user);

        ShopLogoResponse response = shopService.uploadLogo(user.getShop().getId(), file);
        return ResponseEntity.ok(response);
    }

    /**
     * DELETE /api/shops/logo
     * Requires OWNER role.
     */
    @DeleteMapping({"/logo", "/logo/"})
    public ResponseEntity<ShopLogoResponse> removeLogo(Authentication authentication) {
        User user = getAuthenticatedUser(authentication);
        requireOwnerRole(user);

        ShopLogoResponse response = shopService.removeLogo(user.getShop().getId());
        return ResponseEntity.ok(response);
    }

    /**
     * GET /api/shops/{shopId}/logo
     * Stream shop logo image for direct browser rendering.
     */
    @GetMapping("/{shopId}/logo")
    public ResponseEntity<Resource> getShopLogoById(@PathVariable Long shopId) {
        ShopService.LogoResourceResult result = shopService.getLogoResource(shopId);
        return ResponseEntity.ok()
                .contentType(result.mediaType())
                .header(HttpHeaders.CACHE_CONTROL, "no-cache, must-revalidate")
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .body(result.resource());
    }

    /**
     * GET /api/shops/logo
     * Stream authenticated shop's logo.
     */
    @GetMapping({"/logo", "/logo/"})
    public ResponseEntity<Resource> getAuthenticatedShopLogo(Authentication authentication) {
        User user = getAuthenticatedUser(authentication);
        ShopService.LogoResourceResult result = shopService.getLogoResource(user.getShop().getId());
        return ResponseEntity.ok()
                .contentType(result.mediaType())
                .header(HttpHeaders.CACHE_CONTROL, "no-cache, must-revalidate")
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .body(result.resource());
    }
}
