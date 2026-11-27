package com.nexshop.service;

import com.nexshop.dto.ShopLogoResponse;
import com.nexshop.dto.ShopProfileResponse;
import com.nexshop.dto.UpdateShopProfileRequest;
import com.nexshop.model.Shop;
import com.nexshop.repository.ShopRepository;
import com.nexshop.service.storage.FileStorageService;
import com.nexshop.service.storage.ImageValidationHelper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Service
@Transactional
@Slf4j
public class ShopService {

    public static final long MAX_FILE_SIZE_BYTES = ImageValidationHelper.MAX_IMAGE_SIZE_BYTES;

    private final ShopRepository shopRepository;
    private final FileStorageService fileStorageService;

    @Autowired
    public ShopService(ShopRepository shopRepository, FileStorageService fileStorageService) {
        this.shopRepository = shopRepository;
        this.fileStorageService = fileStorageService;
    }

    /**
     * Retrieve shop profile by shop ID.
     */
    @Transactional(readOnly = true)
    public ShopProfileResponse getShopProfile(Long shopId) {
        Shop shop = findShopById(shopId);
        return ShopProfileResponse.fromEntity(shop);
    }

    /**
     * Update shop profile information.
     */
    public ShopProfileResponse updateShopProfile(Long shopId, UpdateShopProfileRequest request) {
        Shop shop = findShopById(shopId);

        String trimmedEmail = request.getEmail().trim().toLowerCase();

        // Enforce unique email check across other shops
        if (shopRepository.existsByEmailAndIdNot(trimmedEmail, shopId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Shop email is already in use by another shop");
        }

        shop.setName(request.getName().trim());
        shop.setEmail(trimmedEmail);
        shop.setPhone(request.getPhone() != null ? request.getPhone().trim() : null);
        shop.setAddress(request.getAddress() != null ? request.getAddress().trim() : null);

        Shop savedShop = shopRepository.save(shop);
        log.info("Updated shop profile for shopId: {}, name: {}", shopId, savedShop.getName());
        return ShopProfileResponse.fromEntity(savedShop);
    }

    /**
     * Upload or replace shop logo.
     * Enforces file size <= 2MB, accepted formats (PNG, JPEG, WebP), and magic bytes content validation.
     */
    public ShopLogoResponse uploadLogo(Long shopId, MultipartFile file) {
        Shop shop = findShopById(shopId);

        String extension = ImageValidationHelper.validateAndDetectImageExtension(file);

        // Delete existing logo from storage if present
        if (shop.getLogoKey() != null && !shop.getLogoKey().isBlank()) {
            fileStorageService.deleteFile(shop.getLogoKey());
        }

        // Generate safe unique filename
        String fileName = "shop_" + shopId + "_" + UUID.randomUUID().toString().replace("-", "") + extension;
        String logoKey = fileStorageService.storeFile(file, "logos", fileName);

        // Web endpoint URL (without exposing server filesystem path)
        String webUrl = "/api/shops/" + shopId + "/logo";
        shop.setLogoKey(logoKey);
        shop.setLogoUrl(webUrl);
        shopRepository.save(shop);

        log.info("Uploaded new logo for shopId: {}, stored key: {}", shopId, logoKey);
        return ShopLogoResponse.builder()
                .message("Shop logo uploaded successfully")
                .logoUrl(webUrl + "?v=" + System.currentTimeMillis())
                .build();
    }

    /**
     * Remove shop logo.
     */
    public ShopLogoResponse removeLogo(Long shopId) {
        Shop shop = findShopById(shopId);

        if (shop.getLogoKey() != null && !shop.getLogoKey().isBlank()) {
            fileStorageService.deleteFile(shop.getLogoKey());
            shop.setLogoKey(null);
            shop.setLogoUrl(null);
            shopRepository.save(shop);
            log.info("Removed logo for shopId: {}", shopId);
        }

        return ShopLogoResponse.builder()
                .message("Shop logo removed successfully")
                .logoUrl(null)
                .build();
    }

    /**
     * Load logo Resource for streaming.
     */
    @Transactional(readOnly = true)
    public LogoResourceResult getLogoResource(Long shopId) {
        Shop shop = findShopById(shopId);

        if (shop.getLogoKey() == null || shop.getLogoKey().isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No logo found for shop ID: " + shopId);
        }

        Resource resource = fileStorageService.loadFileAsResource(shop.getLogoKey());
        MediaType mediaType = ImageValidationHelper.detectMediaType(shop.getLogoKey());
        return new LogoResourceResult(resource, mediaType);
    }

    public record LogoResourceResult(Resource resource, MediaType mediaType) {}

    private Shop findShopById(Long shopId) {
        return shopRepository.findById(shopId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Shop not found with ID: " + shopId));
    }
}
