package com.nexshop.service.storage;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;

/**
 * Shared validation and media-type detection utility for uploaded user and shop images.
 */
public final class ImageValidationHelper {

    public static final long MAX_IMAGE_SIZE_BYTES = 2L * 1024 * 1024; // 2 MB

    private ImageValidationHelper() {
    }

    /**
     * Validates file size (<= 2 MB), extension, and actual magic bytes for PNG, JPEG, and WebP.
     *
     * @return canonical lowercase file extension (".png", ".jpg", or ".webp")
     */
    public static String validateAndDetectImageExtension(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File is required and cannot be empty");
        }

        if (file.getSize() > MAX_IMAGE_SIZE_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File size exceeds the 2 MB maximum limit");
        }

        String originalFilename = file.getOriginalFilename();
        if (originalFilename == null) originalFilename = "";
        String lowerFilename = originalFilename.toLowerCase();
        boolean validExt = lowerFilename.endsWith(".png") || lowerFilename.endsWith(".jpg")
                || lowerFilename.endsWith(".jpeg") || lowerFilename.endsWith(".webp");
        if (!validExt) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid file extension: Allowed formats are PNG, JPEG, and WebP"
            );
        }

        byte[] header = new byte[12];
        int bytesRead;
        try (InputStream is = file.getInputStream()) {
            bytesRead = is.read(header, 0, 12);
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Failed to read uploaded file", e);
        }

        if (bytesRead < 12) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File is too small to be a valid image");
        }

        // PNG signature: 89 50 4E 47 0D 0A 1A 0A
        if ((header[0] & 0xFF) == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47
                && header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A) {
            return ".png";
        }

        // JPEG SOI marker: FF D8 FF
        if ((header[0] & 0xFF) == 0xFF && (header[1] & 0xFF) == 0xD8 && (header[2] & 0xFF) == 0xFF) {
            return ".jpg";
        }

        // WebP signature: RIFF....WEBP
        if (header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46
                && header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50) {
            return ".webp";
        }

        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Invalid image file: file content does not match PNG, JPEG, or WebP format"
        );
    }

    /**
     * Resolves HTTP MediaType from a stored relative key extension.
     */
    public static MediaType detectMediaType(String storageKey) {
        String keyLower = storageKey != null ? storageKey.toLowerCase() : "";
        if (keyLower.endsWith(".jpg") || keyLower.endsWith(".jpeg")) {
            return MediaType.IMAGE_JPEG;
        }
        if (keyLower.endsWith(".webp")) {
            return MediaType.parseMediaType("image/webp");
        }
        return MediaType.IMAGE_PNG;
    }
}

