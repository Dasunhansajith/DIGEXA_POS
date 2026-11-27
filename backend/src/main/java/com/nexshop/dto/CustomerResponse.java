package com.nexshop.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties(ignoreUnknown = true)
public class CustomerResponse {

    private Long id;
    private Long shopId;
    private String name;
    private String phone;
    private String email;
    private String address;
    private String notes;
    private boolean isDeleted;
    private String createdAt;
    private String updatedAt;

    // Optional summary metrics for customer lists
    private Long totalOrders;
    private BigDecimal totalSpent;
}
