package com.nexshop.controller;

import com.nexshop.dto.CustomerRequest;
import com.nexshop.dto.CustomerResponse;
import com.nexshop.dto.CustomerStatsResponse;
import com.nexshop.dto.PageResponse;
import com.nexshop.dto.SaleResponse;
import com.nexshop.model.User;
import com.nexshop.service.CustomerService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping({"/api/customers", "/api/customers/"})
public class CustomerController {

    private final CustomerService customerService;

    @Autowired
    public CustomerController(CustomerService customerService) {
        this.customerService = customerService;
    }

    /**
     * Derive the authenticated user principal exclusively from the verified server-side
     * security context. Never trust or accept a shopId from client request body.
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
     * POST /api/customers
     * Create a new customer for the authenticated shop.
     */
    @PostMapping({"", "/"})
    public ResponseEntity<CustomerResponse> createCustomer(
            @Valid @RequestBody CustomerRequest request,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);
        Long shopId = user.getShop().getId();
        CustomerResponse response = customerService.createCustomer(request, shopId);
        return new ResponseEntity<>(response, HttpStatus.CREATED);
    }

    /**
     * GET /api/customers
     * Search and retrieve paginated customer list for the authenticated shop.
     */
    @GetMapping({"", "/"})
    public ResponseEntity<PageResponse<CustomerResponse>> getCustomers(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);
        Long shopId = user.getShop().getId();
        PageResponse<CustomerResponse> response = customerService.getCustomersPaged(
                shopId, query, page, size, sortBy, sortDir
        );
        return ResponseEntity.ok(response);
    }

    /**
     * GET /api/customers/{id}
     * Retrieve single customer details. Strictly tenant-isolated (returns 404 for cross-tenant).
     */
    @GetMapping("/{id:[0-9]+}")
    public ResponseEntity<CustomerResponse> getCustomerById(
            @PathVariable Long id,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);
        Long shopId = user.getShop().getId();
        CustomerResponse response = customerService.getCustomerById(id, shopId);
        return ResponseEntity.ok(response);
    }

    /**
     * PUT /api/customers/{id}
     * Update customer details. Strictly tenant-isolated.
     */
    @PutMapping("/{id:[0-9]+}")
    public ResponseEntity<CustomerResponse> updateCustomer(
            @PathVariable Long id,
            @Valid @RequestBody CustomerRequest request,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);
        Long shopId = user.getShop().getId();
        CustomerResponse response = customerService.updateCustomer(id, request, shopId);
        return ResponseEntity.ok(response);
    }

    /**
     * DELETE /api/customers/{id}
     * Soft-delete customer so historical sales and receipts are never orphaned.
     */
    @DeleteMapping("/{id:[0-9]+}")
    public ResponseEntity<Void> deleteCustomer(
            @PathVariable Long id,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);
        Long shopId = user.getShop().getId();
        customerService.deleteCustomer(id, shopId);
        return ResponseEntity.noContent().build();
    }

    /**
     * GET /api/customers/{id}/sales
     * Retrieve paginated purchase history for a customer.
     */
    @GetMapping("/{id:[0-9]+}/sales")
    public ResponseEntity<PageResponse<SaleResponse>> getCustomerSales(
            @PathVariable Long id,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);
        Long shopId = user.getShop().getId();
        PageResponse<SaleResponse> response = customerService.getCustomerSales(id, shopId, page, size);
        return ResponseEntity.ok(response);
    }

    /**
     * GET /api/customers/{id}/stats
     * Retrieve aggregated purchase stats for a customer (orders, spent, ATV, last purchase date).
     */
    @GetMapping("/{id:[0-9]+}/stats")
    public ResponseEntity<CustomerStatsResponse> getCustomerStats(
            @PathVariable Long id,
            Authentication authentication
    ) {
        User user = getAuthenticatedUser(authentication);
        Long shopId = user.getShop().getId();
        CustomerStatsResponse response = customerService.getCustomerStats(id, shopId);
        return ResponseEntity.ok(response);
    }
}

