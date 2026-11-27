package com.nexshop.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties(ignoreUnknown = true)
public class InventoryReportResponse {
    private Long totalProducts;
    private Long totalUnitsInStock;
    private Long inStockProducts;
    private Long lowStockProducts;
    private Long outOfStockProducts;
    private BigDecimal retailValuation;
    private BigDecimal costValuation;
    private boolean costValuationAvailable;
    private String costValuationNote;
    private List<InventoryProductResponse> lowStockItems;
    private List<InventoryProductResponse> outOfStockItems;
    private List<InventoryAdjustmentResponse> recentAdjustments;
}

