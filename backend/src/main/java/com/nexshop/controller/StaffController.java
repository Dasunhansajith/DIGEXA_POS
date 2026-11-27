package com.nexshop.controller;

import com.nexshop.dto.CreateStaffRequest;
import com.nexshop.dto.ResetStaffPasswordRequest;
import com.nexshop.dto.StaffMemberResponse;
import com.nexshop.dto.UpdateStaffRequest;
import com.nexshop.dto.UpdateStaffStatusRequest;
import com.nexshop.model.User;
import com.nexshop.service.StaffService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping({"/api/staff", "/api/staff/"})
public class StaffController {

    private final StaffService staffService;

    @Autowired
    public StaffController(StaffService staffService) {
        this.staffService = staffService;
    }

    /**
     * Derive the authenticated OWNER user exclusively from the verified server-side security context.
     * Never trust shopId or userId from client parameters.
     */
    private User requireAuthenticatedOwner(Authentication authentication) {
        if (authentication == null) {
            authentication = SecurityContextHolder.getContext().getAuthentication();
        }
        if (authentication == null || !(authentication.getPrincipal() instanceof User user)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User is not authenticated");
        }
        if (user.getShop() == null || user.getShop().getId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Authenticated user is not associated with any shop");
        }
        if (user.getRole() == null || !"OWNER".equalsIgnoreCase(user.getRole().trim())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: Staff management requires OWNER role");
        }
        return user;
    }

    /**
     * GET /api/staff
     * OWNER only: returns CASHIER accounts belonging to the OWNER's shop.
     */
    @GetMapping
    public ResponseEntity<List<StaffMemberResponse>> listCashiers(Authentication authentication) {
        User owner = requireAuthenticatedOwner(authentication);
        return ResponseEntity.ok(staffService.listCashiers(owner.getShop().getId()));
    }

    /**
     * POST /api/staff
     * OWNER only: creates a new ACTIVE CASHIER account in the OWNER's shop.
     */
    @PostMapping
    public ResponseEntity<StaffMemberResponse> createCashier(
            @Valid @RequestBody CreateStaffRequest request,
            Authentication authentication
    ) {
        User owner = requireAuthenticatedOwner(authentication);
        StaffMemberResponse created = staffService.createCashier(owner.getShop().getId(), request);
        return new ResponseEntity<>(created, HttpStatus.CREATED);
    }

    /**
     * PUT /api/staff/{id}
     * OWNER only: updates a same-shop CASHIER's fullName and email.
     */
    @PutMapping("/{id}")
    public ResponseEntity<StaffMemberResponse> updateCashier(
            @PathVariable Long id,
            @Valid @RequestBody UpdateStaffRequest request,
            Authentication authentication
    ) {
        User owner = requireAuthenticatedOwner(authentication);
        return ResponseEntity.ok(staffService.updateCashier(owner.getShop().getId(), id, request));
    }

    /**
     * PATCH /api/staff/{id}/status
     * OWNER only: activates or deactivates a same-shop CASHIER account.
     */
    @PatchMapping("/{id}/status")
    public ResponseEntity<StaffMemberResponse> updateCashierStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateStaffStatusRequest request,
            Authentication authentication
    ) {
        User owner = requireAuthenticatedOwner(authentication);
        return ResponseEntity.ok(staffService.updateCashierStatus(owner.getShop().getId(), id, request));
    }

    /**
     * PUT /api/staff/{id}/password
     * OWNER only: resets a same-shop CASHIER's password and sets mustChangePassword=true.
     */
    @PutMapping("/{id}/password")
    public ResponseEntity<Map<String, Object>> resetCashierPassword(
            @PathVariable Long id,
            @Valid @RequestBody ResetStaffPasswordRequest request,
            Authentication authentication
    ) {
        User owner = requireAuthenticatedOwner(authentication);
        staffService.resetCashierPassword(owner.getShop().getId(), id, request);
        return ResponseEntity.ok(Map.of(
                "message", "Cashier password reset successfully",
                "mustChangePassword", true
        ));
    }
}

