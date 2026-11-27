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
public class SalesReportResponse {
    private String period;
    private String startDate;
    private String endDate;
    private BigDecimal totalRevenue;
    private Long totalTransactions;
    private BigDecimal averageOrderValue;
    private Long totalItemsSold;
    private List<DailySalesBreakdown> dailyBreakdown;
    private List<PaymentMethodBreakdown> paymentMethodBreakdown;
}

