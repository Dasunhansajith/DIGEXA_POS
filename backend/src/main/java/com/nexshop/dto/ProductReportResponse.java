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
public class ProductReportResponse {
    private String period;
    private String startDate;
    private String endDate;
    private Long totalProductsSold;
    private Long totalUnitsSold;
    private BigDecimal totalProductRevenue;
    private PageResponse<ProductPerformanceDto> products;
    private List<CategoryPerformanceDto> categoryPerformance;
}

