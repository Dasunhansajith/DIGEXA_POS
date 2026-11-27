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
public class ProductPerformanceDto {
    private Long productId;
    private String productName;
    private String category;
    private Long unitsSold;
    private BigDecimal revenue;
    private BigDecimal averagePrice;
    private Integer currentStock;
}

