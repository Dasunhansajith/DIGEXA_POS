package com.nexshop.service.storage;

import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

/**
 * Storage abstraction interface for file uploads (e.g., shop logos, receipts).
 * Implementations can target local filesystem storage (development) or cloud object storage
 * such as AWS S3, Google Cloud Storage, or Cloudflare R2 (production).
 */
public interface FileStorageService {

    /**
     * Store an uploaded file in a target subdirectory with a generated unique filename.
     *
     * @param file the uploaded multipart file
     * @param subdirectory logical folder or prefix (e.g., "logos")
     * @param fileName generated unique filename
     * @return the relative storage path / key
     */
    String storeFile(MultipartFile file, String subdirectory, String fileName);

    /**
     * Load a stored file as a Spring Resource.
     *
     * @param relativePath relative storage path / key
     * @return the file resource
     */
    Resource loadFileAsResource(String relativePath);

    /**
     * Delete a stored file from storage.
     *
     * @param relativePath relative storage path / key
     */
    void deleteFile(String relativePath);
}

