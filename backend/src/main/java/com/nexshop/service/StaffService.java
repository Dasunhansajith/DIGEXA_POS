package com.nexshop.service;

import com.nexshop.dto.CreateStaffRequest;
import com.nexshop.dto.ResetStaffPasswordRequest;
import com.nexshop.dto.StaffMemberResponse;
import com.nexshop.dto.UpdateStaffRequest;
import com.nexshop.dto.UpdateStaffStatusRequest;
import com.nexshop.model.Shop;
import com.nexshop.model.User;
import com.nexshop.repository.ShopRepository;
import com.nexshop.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.stream.Collectors;

@Service
@Transactional
@Slf4j
public class StaffService {

    private static final String CASHIER_ROLE = "CASHIER";

    private final UserRepository userRepository;
    private final ShopRepository shopRepository;
    private final PasswordEncoder passwordEncoder;

    @Autowired
    public StaffService(
            UserRepository userRepository,
            ShopRepository shopRepository,
            PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.shopRepository = shopRepository;
        this.passwordEncoder = passwordEncoder;
    }

    /**
     * List all CASHIER accounts belonging strictly to the authenticated OWNER's shop.
     */
    @Transactional(readOnly = true)
    public List<StaffMemberResponse> listCashiers(Long ownerShopId) {
        return userRepository.findByShop_IdAndRoleIgnoreCaseOrderByCreatedAtDesc(ownerShopId, CASHIER_ROLE)
                .stream()
                .map(StaffMemberResponse::fromEntity)
                .collect(Collectors.toList());
    }

    /**
     * Create a new ACTIVE CASHIER account assigned strictly to the authenticated OWNER's shop.
     */
    public StaffMemberResponse createCashier(Long ownerShopId, CreateStaffRequest request) {
        Shop shop = shopRepository.findById(ownerShopId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Shop not found"));

        String normalizedEmail = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        }

        PasswordPolicyHelper.validatePasswordStrength(request.getPassword());

        User cashier = new User();
        cashier.setFullName(request.getFullName().trim());
        cashier.setEmail(normalizedEmail);
        cashier.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        cashier.setRole(CASHIER_ROLE);
        cashier.setStatus("ACTIVE");
        cashier.setActive(Boolean.TRUE);
        cashier.setMustChangePassword(Boolean.FALSE);
        cashier.setShop(shop);

        User saved = userRepository.save(cashier);
        log.info("Created CASHIER account id={} for shopId={}", saved.getId(), ownerShopId);
        return StaffMemberResponse.fromEntity(saved);
    }

    /**
     * Update a same-shop CASHIER's fullName and email. Role and shop remain immutable.
     */
    public StaffMemberResponse updateCashier(Long ownerShopId, Long staffId, UpdateStaffRequest request) {
        User cashier = findSameShopCashier(ownerShopId, staffId);

        String normalizedEmail = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmailAndIdNot(normalizedEmail, staffId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email address is already in use by another account");
        }

        cashier.setFullName(request.getFullName().trim());
        cashier.setEmail(normalizedEmail);

        User saved = userRepository.save(cashier);
        log.info("Updated CASHIER id={} for shopId={}", staffId, ownerShopId);
        return StaffMemberResponse.fromEntity(saved);
    }

    /**
     * Activate or deactivate a same-shop CASHIER account.
     */
    public StaffMemberResponse updateCashierStatus(Long ownerShopId, Long staffId, UpdateStaffStatusRequest request) {
        User cashier = findSameShopCashier(ownerShopId, staffId);

        boolean nextActive = Boolean.TRUE.equals(request.getActive());
        cashier.setActive(nextActive);
        cashier.setStatus(nextActive ? "ACTIVE" : "INACTIVE");

        User saved = userRepository.save(cashier);
        log.info("Updated CASHIER id={} active={} for shopId={}", staffId, nextActive, ownerShopId);
        return StaffMemberResponse.fromEntity(saved);
    }

    /**
     * Set a temporary password for a same-shop CASHIER and require password change after next login.
     */
    public void resetCashierPassword(Long ownerShopId, Long staffId, ResetStaffPasswordRequest request) {
        User cashier = findSameShopCashier(ownerShopId, staffId);

        PasswordPolicyHelper.validatePasswordStrength(request.getNewPassword());

        cashier.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        cashier.setMustChangePassword(Boolean.TRUE);
        userRepository.save(cashier);
        log.info("Reset password for CASHIER id={} in shopId={} (mustChangePassword=true)", staffId, ownerShopId);
    }

    private User findSameShopCashier(Long ownerShopId, Long staffId) {
        User target = userRepository.findByIdAndShop_Id(staffId, ownerShopId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Staff member not found in your shop"
                ));

        if (!CASHIER_ROLE.equalsIgnoreCase(target.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only CASHIER accounts can be managed via staff management"
            );
        }
        return target;
    }
}

