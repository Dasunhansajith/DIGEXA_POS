package com.nexshop.controller;

import com.nexshop.dto.InventoryReportResponse;
import com.nexshop.dto.ProductReportResponse;
import com.nexshop.dto.ProfitReportResponse;
import com.nexshop.dto.SalesReportResponse;
import com.nexshop.model.User;
import com.nexshop.service.ReportService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

@RestController
@RequestMapping({"/api/reports", "/api/reports/"})
public class ReportController {

    private final ReportService reportService;

    @Autowired
    public ReportController(ReportService reportService) {
        this.reportService = reportService;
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
     * Enforce OWNER role for sensitive financial reports.
     */
    private void requireOwnerRole(User user) {
        if (user.getRole() == null || !"OWNER".equalsIgnoreCase(user.getRole().trim())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: Financial reports require OWNER role");
        }
    }

    /**
     * GET /api/reports/sales
     * Requires OWNER role.
     */
    @GetMapping({"/sales", "/sales/"})
    public ResponseEntity<SalesReportResponse> getSalesReport(
            @RequestParam(required = false) String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);
        requireOwnerRole(user);

        SalesReportResponse response = reportService.getSalesReport(
                user.getShop().getId(), period, startDate, endDate
        );
        return ResponseEntity.ok(response);
    }

    /**
     * GET /api/reports/products
     * Accessible by authenticated shop staff.
     */
    @GetMapping({"/products", "/products/"})
    public ResponseEntity<ProductReportResponse> getProductReport(
            @RequestParam(required = false) String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false, defaultValue = "0") Integer page,
            @RequestParam(required = false, defaultValue = "20") Integer size,
            @RequestParam(required = false, defaultValue = "revenue") String sortBy,
            @RequestParam(required = false, defaultValue = "desc") String sortDir,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);

        ProductReportResponse response = reportService.getProductReport(
                user.getShop().getId(), period, startDate, endDate, page, size, sortBy, sortDir
        );
        return ResponseEntity.ok(response);
    }

    /**
     * GET /api/reports/inventory
     * Accessible by authenticated shop staff.
     */
    @GetMapping({"/inventory", "/inventory/"})
    public ResponseEntity<InventoryReportResponse> getInventoryReport(Authentication authentication) {
        User user = getAuthenticatedUser(authentication);

        InventoryReportResponse response = reportService.getInventoryReport(user.getShop().getId());
        return ResponseEntity.ok(response);
    }

    /**
     * GET /api/reports/profit
     * Requires OWNER role.
     * Returns documented UNAVAILABLE status since cost price is not tracked in schema.
     */
    @GetMapping({"/profit", "/profit/"})
    public ResponseEntity<ProfitReportResponse> getProfitReport(
            @RequestParam(required = false) String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);
        requireOwnerRole(user);

        ProfitReportResponse response = reportService.getProfitReport(
                user.getShop().getId(), period, startDate, endDate
        );
        return ResponseEntity.ok(response);
    }

    /**
     * GET /api/reports/export
     * Query params: type (sales, products, inventory), period, startDate, endDate.
     * If type is sales, requires OWNER role.
     */
    @GetMapping({"/export", "/export/"})
    public ResponseEntity<byte[]> exportReport(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);

        if (type == null || type.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Report export type is required (sales, products, inventory)");
        }

        String normalizedType = type.trim().toLowerCase();
        if ("sales".equals(normalizedType)) {
            requireOwnerRole(user);
        }

        byte[] csvData = reportService.exportReportToCsv(
                user.getShop().getId(), normalizedType, period, startDate, endDate
        );

        String dateStr = LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        String filename = String.format("digexa-%s-report-%s.csv", normalizedType, dateStr);

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csvData);
    }
}

