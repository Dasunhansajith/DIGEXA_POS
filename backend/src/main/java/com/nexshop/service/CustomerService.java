package com.nexshop.service;

import com.nexshop.dto.CustomerRequest;
import com.nexshop.dto.CustomerResponse;
import com.nexshop.dto.CustomerStatsResponse;
import com.nexshop.dto.PageResponse;
import com.nexshop.dto.SaleResponse;
import com.nexshop.model.Customer;
import com.nexshop.model.Sale;
import com.nexshop.model.Shop;
import com.nexshop.repository.CustomerRepository;
import com.nexshop.repository.SaleRepository;
import com.nexshop.repository.ShopRepository;
import jakarta.persistence.criteria.Predicate;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

@Service
@Slf4j
public class CustomerService {

    private final CustomerRepository customerRepository;
    private final ShopRepository shopRepository;
    private final SaleRepository saleRepository;
    private final SaleService saleService;

    @Autowired
    public CustomerService(
            CustomerRepository customerRepository,
            ShopRepository shopRepository,
            SaleRepository saleRepository,
            SaleService saleService
    ) {
        this.customerRepository = customerRepository;
        this.shopRepository = shopRepository;
        this.saleRepository = saleRepository;
        this.saleService = saleService;
    }

    /**
     * Create a new customer record strictly scoped to the authenticated shop.
     * Documented Duplicate Phone Policy:
     * Phone numbers are indexed for efficient lookup, but are NOT constrained to be DB-unique.
     * Multiple customers may legitimately share a phone number (e.g. corporate lines or family).
     * The system never silently merges distinct customer records.
     */
    @Transactional
    public CustomerResponse createCustomer(CustomerRequest request, Long shopId) {
        Shop shop = shopRepository.findById(shopId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Shop not found with ID: " + shopId));

        Customer customer = Customer.builder()
                .shop(shop)
                .name(request.getName().trim())
                .phone(request.getPhone() != null && !request.getPhone().isBlank() ? request.getPhone().trim() : null)
                .email(request.getEmail() != null && !request.getEmail().isBlank() ? request.getEmail().trim().toLowerCase(Locale.ROOT) : null)
                .address(request.getAddress() != null && !request.getAddress().isBlank() ? request.getAddress().trim() : null)
                .notes(request.getNotes() != null && !request.getNotes().isBlank() ? request.getNotes().trim() : null)
                .isDeleted(false)
                .build();

        Customer saved = customerRepository.save(customer);
        log.info("Created customer id={} for shopId={}", saved.getId(), shopId);
        return mapToResponse(saved);
    }

    /**
     * Retrieve paginated and filtered customers strictly isolated to the authenticated shop.
     * Excludes soft-deleted customers.
     */
    @Transactional(readOnly = true)
    public PageResponse<CustomerResponse> getCustomersPaged(
            Long shopId,
            String query,
            Integer page,
            Integer size,
            String sortBy,
            String sortDir
    ) {
        int targetPage = (page != null) ? Math.max(0, page) : 0;
        int targetSize = (size != null) ? Math.min(Math.max(1, size), 100) : 20;

        String sortField = "createdAt";
        if (sortBy != null && !sortBy.isBlank()) {
            String trimmed = sortBy.trim();
            if ("name".equalsIgnoreCase(trimmed)) {
                sortField = "name";
            } else if ("createdAt".equalsIgnoreCase(trimmed)) {
                sortField = "createdAt";
            } else if ("updatedAt".equalsIgnoreCase(trimmed)) {
                sortField = "updatedAt";
            } else {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Invalid sortBy: " + sortBy + ". Allowed: name, createdAt, updatedAt");
            }
        }

        Sort.Direction direction = Sort.Direction.DESC;
        if (sortDir != null && !sortDir.isBlank()) {
            String trimmed = sortDir.trim().toLowerCase(Locale.ROOT);
            if ("asc".equals(trimmed)) {
                direction = Sort.Direction.ASC;
            } else if ("desc".equals(trimmed)) {
                direction = Sort.Direction.DESC;
            } else {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Invalid sortDir: " + sortDir + ". Allowed: asc, desc");
            }
        }

        Pageable pageable = PageRequest.of(targetPage, targetSize, Sort.by(direction, sortField));
        Specification<Customer> spec = buildCustomerSpecification(shopId, query);

        Page<Customer> pageResult = customerRepository.findAll(spec, pageable);
        List<CustomerResponse> content = pageResult.getContent().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());

        return PageResponse.<CustomerResponse>builder()
                .content(content)
                .page(pageResult.getNumber())
                .size(pageResult.getSize())
                .totalElements(pageResult.getTotalElements())
                .totalPages(pageResult.getTotalPages())
                .build();
    }

    /**
     * Retrieve single customer by ID, strictly isolated to the authenticated shop.
     * Returns 404 for cross-tenant or soft-deleted records.
     */
    @Transactional(readOnly = true)
    public CustomerResponse getCustomerById(Long id, Long shopId) {
        Customer customer = customerRepository.findByIdAndShop_IdAndIsDeletedFalse(id, shopId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Customer not found with ID: " + id));
        return mapToResponse(customer);
    }

    /**
     * Update customer details.
     * Strictly verifies tenant ownership before updating.
     */
    @Transactional
    public CustomerResponse updateCustomer(Long id, CustomerRequest request, Long shopId) {
        Customer customer = customerRepository.findByIdAndShop_IdAndIsDeletedFalse(id, shopId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Customer not found with ID: " + id));

        customer.setName(request.getName().trim());
        customer.setPhone(request.getPhone() != null && !request.getPhone().isBlank() ? request.getPhone().trim() : null);
        customer.setEmail(request.getEmail() != null && !request.getEmail().isBlank() ? request.getEmail().trim().toLowerCase(Locale.ROOT) : null);
        customer.setAddress(request.getAddress() != null && !request.getAddress().isBlank() ? request.getAddress().trim() : null);
        customer.setNotes(request.getNotes() != null && !request.getNotes().isBlank() ? request.getNotes().trim() : null);

        Customer updated = customerRepository.save(customer);
        log.info("Updated customer id={} for shopId={}", updated.getId(), shopId);
        return mapToResponse(updated);
    }

    /**
     * Soft delete customer so historical sales and receipts are never orphaned.
     */
    @Transactional
    public void deleteCustomer(Long id, Long shopId) {
        Customer customer = customerRepository.findByIdAndShop_IdAndIsDeletedFalse(id, shopId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Customer not found with ID: " + id));

        customer.setDeleted(true);
        customerRepository.save(customer);
        log.info("Soft-deleted customer id={} for shopId={}", id, shopId);
    }

    /**
     * Retrieve completed sales purchase history for a customer.
     */
    @Transactional(readOnly = true)
    public PageResponse<SaleResponse> getCustomerSales(
            Long customerId,
            Long shopId,
            Integer page,
            Integer size
    ) {
        // Verify customer exists and belongs to authenticated shop
        customerRepository.findByIdAndShop_IdAndIsDeletedFalse(customerId, shopId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Customer not found with ID: " + customerId));

        int targetPage = (page != null) ? Math.max(0, page) : 0;
        int targetSize = (size != null) ? Math.min(Math.max(1, size), 100) : 20;

        Pageable pageable = PageRequest.of(targetPage, targetSize);
        Page<Sale> salesPage = saleRepository.findAllByShop_IdAndCustomer_IdAndStatusOrderByCreatedAtDesc(
                shopId, customerId, "COMPLETED", pageable
        );

        List<SaleResponse> content = salesPage.getContent().stream()
                .map(saleService::mapToSaleResponse)
                .collect(Collectors.toList());

        return PageResponse.<SaleResponse>builder()
                .content(content)
                .page(salesPage.getNumber())
                .size(salesPage.getSize())
                .totalElements(salesPage.getTotalElements())
                .totalPages(salesPage.getTotalPages())
                .build();
    }

    /**
     * Retrieve aggregated customer purchase statistics:
     * totalOrders, totalSpent, averageOrderValue, lastPurchaseDate.
     */
    @Transactional(readOnly = true)
    public CustomerStatsResponse getCustomerStats(Long customerId, Long shopId) {
        // Verify customer exists and belongs to authenticated shop
        customerRepository.findByIdAndShop_IdAndIsDeletedFalse(customerId, shopId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Customer not found with ID: " + customerId));

        List<Object[]> statsList = saleRepository.getCustomerStats(shopId, customerId);

        long totalOrders = 0L;
        BigDecimal totalSpent = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        LocalDateTime lastPurchaseDate = null;

        if (statsList != null && !statsList.isEmpty() && statsList.get(0) != null) {
            Object[] row = statsList.get(0);
            if (row[0] instanceof Number numOrders) {
                totalOrders = numOrders.longValue();
            }
            if (row[1] instanceof BigDecimal spent) {
                totalSpent = spent.setScale(2, RoundingMode.HALF_UP);
            }
            if (row[2] instanceof LocalDateTime ldt) {
                lastPurchaseDate = ldt;
            } else if (row[2] instanceof Timestamp ts) {
                lastPurchaseDate = ts.toLocalDateTime();
            }
        }

        BigDecimal averageOrderValue = totalOrders > 0
                ? totalSpent.divide(BigDecimal.valueOf(totalOrders), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        return CustomerStatsResponse.builder()
                .totalOrders(totalOrders)
                .totalSpent(totalSpent)
                .averageOrderValue(averageOrderValue)
                .lastPurchaseDate(lastPurchaseDate != null ? lastPurchaseDate.toString() : null)
                .build();
    }

    /**
     * Dynamic Specification for multi-tenant Customer search.
     */
    private Specification<Customer> buildCustomerSpecification(Long shopId, String query) {
        return (root, criteriaQuery, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            // 1. Strict multi-tenant isolation
            predicates.add(cb.equal(root.get("shop").get("id"), shopId));

            // 2. Active (not soft-deleted)
            predicates.add(cb.equal(root.get("isDeleted"), false));

            // 3. Search query across name, phone, email
            if (query != null && !query.trim().isEmpty()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                Predicate nameMatch = cb.like(cb.lower(root.get("name")), pattern);
                Predicate phoneMatch = cb.like(root.get("phone"), "%" + query.trim() + "%");
                Predicate emailMatch = cb.like(cb.lower(root.get("email")), pattern);
                predicates.add(cb.or(nameMatch, phoneMatch, emailMatch));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    /**
     * Map Customer entity to CustomerResponse DTO.
     */
    public CustomerResponse mapToResponse(Customer customer) {
        return CustomerResponse.builder()
                .id(customer.getId())
                .shopId(customer.getShop() != null ? customer.getShop().getId() : null)
                .name(customer.getName())
                .phone(customer.getPhone())
                .email(customer.getEmail())
                .address(customer.getAddress())
                .notes(customer.getNotes())
                .isDeleted(customer.isDeleted())
                .createdAt(customer.getCreatedAt() != null ? customer.getCreatedAt().toString() : null)
                .updatedAt(customer.getUpdatedAt() != null ? customer.getUpdatedAt().toString() : null)
                .build();
    }
}
