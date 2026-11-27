package com.nexshop.service.storage;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;

/**
 * Local filesystem implementation of {@link FileStorageService}.
 * <p>
 * <b>DEPLOYMENT NOTE & CLOUD LIMITATIONS:</b>
 * This local disk storage service is designed exclusively for local development, testing,
 * and single-node monolithic servers with persistent disk volumes.
 * In containerized, serverless, or auto-scaling cloud hosting environments (such as AWS ECS/Fargate,
 * Google Cloud Run, Heroku, Railway, or Kubernetes without persistent volume claims), container filesystems
 * are <i>ephemeral</i>. Any files written to the local container disk will be lost upon container restart,
 * redeployment, or scaling events.
 * For cloud production deployments, replace this service with a cloud object storage implementation
 * (e.g. AWS S3, Google Cloud Storage, Azure Blob Storage, or Cloudflare R2) implementing {@link FileStorageService}.
 */
@Service
@Slf4j
public class LocalStorageService implements FileStorageService {

    private final Path rootLocation;

    public LocalStorageService(@Value("${app.upload.dir:./uploads}") String uploadDir) {
        this.rootLocation = Paths.get(uploadDir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.rootLocation);
            log.info("Initialized local upload storage at: {}", this.rootLocation);
        } catch (IOException e) {
            throw new RuntimeException("Could not initialize local storage directory at " + uploadDir, e);
        }
    }

    @Override
    public String storeFile(MultipartFile file, String subdirectory, String fileName) {
        if (file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Failed to store empty file");
        }

        try {
            Path targetDir = this.rootLocation.resolve(subdirectory).normalize();
            if (!Files.exists(targetDir)) {
                Files.createDirectories(targetDir);
            }

            Path destinationFile = targetDir.resolve(fileName).normalize();

            // Path Traversal Security Verification
            if (!destinationFile.startsWith(this.rootLocation)) {
                log.warn("Security Alert: Path traversal attempt prevented. Attempted path: {}", destinationFile);
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid file storage path");
            }

            try (InputStream inputStream = file.getInputStream()) {
                Files.copy(inputStream, destinationFile, StandardCopyOption.REPLACE_EXISTING);
            }

            log.info("Stored file successfully at logical path: {}/{}", subdirectory, fileName);
            return subdirectory + "/" + fileName;
        } catch (IOException e) {
            log.error("Failed to store file: {}", fileName, e);
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to store file on disk", e);
        }
    }

    @Override
    public Resource loadFileAsResource(String relativePath) {
        try {
            Path filePath = this.rootLocation.resolve(relativePath).normalize();

            // Path Traversal Security Verification
            if (!filePath.startsWith(this.rootLocation)) {
                log.warn("Security Alert: Path traversal attempt prevented. Attempted path: {}", filePath);
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid file path");
            }

            Resource resource = new UrlResource(filePath.toUri());
            if (resource.exists() && resource.isReadable()) {
                return resource;
            } else {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "File not found: " + relativePath);
            }
        } catch (MalformedURLException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "File not found: " + relativePath, e);
        }
    }

    @Override
    public void deleteFile(String relativePath) {
        if (relativePath == null || relativePath.isBlank()) {
            return;
        }
        try {
            Path filePath = this.rootLocation.resolve(relativePath).normalize();

            // Path Traversal Security Verification
            if (!filePath.startsWith(this.rootLocation)) {
                log.warn("Security Alert: Path traversal attempt prevented. Attempted path: {}", filePath);
                return;
            }

            boolean deleted = Files.deleteIfExists(filePath);
            if (deleted) {
                log.info("Deleted file from storage: {}", relativePath);
            }
        } catch (IOException e) {
            log.warn("Could not delete file {}: {}", relativePath, e.getMessage());
        }
    }
}

