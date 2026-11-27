package com.nexshop.service;

import com.nexshop.dto.*;
import com.nexshop.model.InventoryAdjustment;
import com.nexshop.model.Product;
import com.nexshop.model.Sale;
import com.nexshop.model.SaleItem;
import com.nexshop.repository.InventoryAdjustmentRepository;
import com.nexshop.repository.ProductRepository;
import com.nexshop.repository.SaleItemRepository;
import com.nexshop.repository.SaleRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayOutputStream;
import java.io.OutputStreamWriter;
import java.io.PrintWriter;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
@Slf4j
public class ReportService {

    private final SaleRepository saleRepository;
    private final SaleItemRepository saleItemRepository;
    private final ProductRepository productRepository;
    private final InventoryAdjustmentRepository inventoryAdjustmentRepository;
    private final AnalyticsService analyticsService;

    @Autowired
    public ReportService(
            SaleRepository saleRepository,
            SaleItemRepository saleItemRepository,
            ProductRepository productRepository,
            InventoryAdjustmentRepository inventoryAdjustmentRepository,
            AnalyticsService analyticsService
    ) {
        this.saleRepository = saleRepository;
        this.saleItemRepository = saleItemRepository;
        this.productRepository = productRepository;
        this.inventoryAdjustmentRepository = inventoryAdjustmentRepository;
        this.analyticsService = analyticsService;
    }

    /**
     * Generate Comprehensive Sales Report.
     */
    public SalesReportResponse getSalesReport(Long shopId, String period, LocalDate customStartDate, LocalDate customEndDate) {
        AnalyticsService.DateRange range = analyticsService.resolveDateRange(period, customStartDate, customEndDate);

        BigDecimal totalRevenue = saleRepository.calculateTotalRevenue(
                shopId, range.startDateTime(), range.endDateTimeExclusive()
        );
        if (totalRevenue == null) totalRevenue = BigDecimal.ZERO;
        totalRevenue = totalRevenue.setScale(2, RoundingMode.HALF_UP);

        Long totalTransactions = saleRepository.countCompletedSales(
                shopId, range.startDateTime(), range.endDateTimeExclusive()
        );
        if (totalTransactions == null) totalTransactions = 0L;

        Long totalItemsSold = saleItemRepository.sumSoldQuantities(
                shopId, range.startDateTime(), range.endDateTimeExclusive()
        );
        if (totalItemsSold == null) totalItemsSold = 0L;

        BigDecimal averageOrderValue = totalTransactions > 0
                ? totalRevenue.divide(BigDecimal.valueOf(totalTransactions), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        // Daily breakdown
        List<Sale> sales = saleRepository.findCompletedSalesWithItemsInRange(
                shopId, range.startDateTime(), range.endDateTimeExclusive()
        );

        Map<LocalDate, BigDecimal> dayRevenue = new HashMap<>();
        Map<LocalDate, Long> dayTransactions = new HashMap<>();
        Map<LocalDate, Long> dayItems = new HashMap<>();

        for (Sale sale : sales) {
            LocalDate date = sale.getCreatedAt() != null ? sale.getCreatedAt().toLocalDate() : range.startDate();
            dayRevenue.merge(date, sale.getTotalAmount() != null ? sale.getTotalAmount() : BigDecimal.ZERO, BigDecimal::add);
            dayTransactions.merge(date, 1L, Long::sum);

            long itemsCount = 0L;
            if (sale.getItems() != null) {
                for (SaleItem item : sale.getItems()) {
                    if (item.getQuantity() != null) itemsCount += item.getQuantity();
                }
            }
            dayItems.merge(date, itemsCount, Long::sum);
        }

        List<DailySalesBreakdown> dailyBreakdown = new ArrayList<>();
        LocalDate cur = range.startDate();
        while (!cur.isAfter(range.endDate())) {
            BigDecimal rev = dayRevenue.getOrDefault(cur, BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
            long tx = dayTransactions.getOrDefault(cur, 0L);
            long itm = dayItems.getOrDefault(cur, 0L);
            BigDecimal aov = tx > 0
                    ? rev.divide(BigDecimal.valueOf(tx), 2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

            dailyBreakdown.add(DailySalesBreakdown.builder()
                    .date(cur.toString())
                    .transactions(tx)
                    .itemsSold(itm)
                    .revenue(rev)
                    .averageOrderValue(aov)
                    .build());
            cur = cur.plusDays(1);
        }

        // Payment method breakdown
        List<Object[]> pmRows = saleRepository.getPaymentMethodBreakdown(
                shopId, range.startDateTime(), range.endDateTimeExclusive()
        );
        List<PaymentMethodBreakdown> paymentMethodBreakdown = new ArrayList<>();
        for (Object[] row : pmRows) {
            String pm = (String) row[0];
            long tx = ((Number) row[1]).longValue();
            BigDecimal rev = ((BigDecimal) row[2]).setScale(2, RoundingMode.HALF_UP);
            BigDecimal percentage = totalRevenue.compareTo(BigDecimal.ZERO) > 0
                    ? rev.multiply(BigDecimal.valueOf(100)).divide(totalRevenue, 2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

            paymentMethodBreakdown.add(PaymentMethodBreakdown.builder()
                    .paymentMethod(pm != null ? pm : "OTHER")
                    .transactions(tx)
                    .revenue(rev)
                    .percentage(percentage)
                    .build());
        }

        return SalesReportResponse.builder()
                .period(range.periodLabel())
                .startDate(range.startDate().toString())
                .endDate(range.endDate().toString())
                .totalRevenue(totalRevenue)
                .totalTransactions(totalTransactions)
                .averageOrderValue(averageOrderValue)
                .totalItemsSold(totalItemsSold)
                .dailyBreakdown(dailyBreakdown)
                .paymentMethodBreakdown(paymentMethodBreakdown)
                .build();
    }

    /**
     * Generate Comprehensive Product Performance Report.
     */
    public ProductReportResponse getProductReport(
            Long shopId,
            String period,
            LocalDate customStartDate,
            LocalDate customEndDate,
            Integer page,
            Integer size,
            String sortBy,
            String sortDir
    ) {
        AnalyticsService.DateRange range = analyticsService.resolveDateRange(period, customStartDate, customEndDate);

        int targetPage = (page != null) ? Math.max(0, page) : 0;
        int targetSize = (size != null) ? Math.min(Math.max(1, size), 100) : 20;

        String sortField = (sortBy != null && !sortBy.isBlank()) ? sortBy.trim() : "revenue";
        String direction = (sortDir != null && !sortDir.isBlank()) ? sortDir.trim().toLowerCase(Locale.ROOT) : "desc";

        if (!List.of("revenue", "unitsSold", "quantitySold", "name").contains(sortField)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Invalid sortBy: " + sortBy + ". Allowed: revenue, unitsSold, name");
        }
        if (!List.of("asc", "desc").contains(direction)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Invalid sortDir: " + sortDir + ". Allowed: asc, desc");
        }

        // Database aggregated product performance
        List<Object[]> rawPerformance = saleItemRepository.getProductPerformance(
                shopId, range.startDateTime(), range.endDateTimeExclusive()
        );

        List<ProductPerformanceDto> allProducts = new ArrayList<>();
        long totalUnitsSold = 0L;
        BigDecimal totalProductRevenue = BigDecimal.ZERO;

        for (Object[] row : rawPerformance) {
            Long prodId = row[0] != null ? ((Number) row[0]).longValue() : null;
            String prodName = (String) row[1];
            String category = (String) row[2];
            long units = row[3] != null ? ((Number) row[3]).longValue() : 0L;
            BigDecimal revenue = row[4] != null ? ((BigDecimal) row[4]).setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            Integer stock = row[5] != null ? ((Number) row[5]).intValue() : null;

            totalUnitsSold += units;
            totalProductRevenue = totalProductRevenue.add(revenue);

            BigDecimal avgPrice = units > 0
                    ? revenue.divide(BigDecimal.valueOf(units), 2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

            allProducts.add(ProductPerformanceDto.builder()
                    .productId(prodId)
                    .productName(prodName)
                    .category(category != null ? category : "Uncategorized")
                    .unitsSold(units)
                    .revenue(revenue)
                    .averagePrice(avgPrice)
                    .currentStock(stock)
                    .build());
        }

        // Sorting
        Comparator<ProductPerformanceDto> comparator;
        if ("unitsSold".equalsIgnoreCase(sortField) || "quantitySold".equalsIgnoreCase(sortField)) {
            comparator = Comparator.comparing(ProductPerformanceDto::getUnitsSold);
        } else if ("name".equalsIgnoreCase(sortField)) {
            comparator = Comparator.comparing(ProductPerformanceDto::getProductName, String.CASE_INSENSITIVE_ORDER);
        } else {
            comparator = Comparator.comparing(ProductPerformanceDto::getRevenue);
        }

        if ("desc".equals(direction)) {
            comparator = comparator.reversed();
        }
        allProducts.sort(comparator);

        // Paginate in memory from database aggregated result set
        int totalElements = allProducts.size();
        int totalPages = (int) Math.ceil((double) totalElements / targetSize);
        int fromIndex = Math.min(targetPage * targetSize, totalElements);
        int toIndex = Math.min(fromIndex + targetSize, totalElements);
        List<ProductPerformanceDto> pageContent = allProducts.subList(fromIndex, toIndex);

        PageResponse<ProductPerformanceDto> pagedResponse = PageResponse.<ProductPerformanceDto>builder()
                .content(pageContent)
                .page(targetPage)
                .size(targetSize)
                .totalElements(totalElements)
                .totalPages(totalPages)
                .build();

        // Category breakdown
        List<Object[]> rawCategories = saleItemRepository.getCategoryPerformance(
                shopId, range.startDateTime(), range.endDateTimeExclusive()
        );
        List<CategoryPerformanceDto> categoryPerformance = new ArrayList<>();
        for (Object[] row : rawCategories) {
            String cat = (String) row[0];
            long units = row[1] != null ? ((Number) row[1]).longValue() : 0L;
            BigDecimal rev = row[2] != null ? ((BigDecimal) row[2]).setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            BigDecimal percentage = totalProductRevenue.compareTo(BigDecimal.ZERO) > 0
                    ? rev.multiply(BigDecimal.valueOf(100)).divide(totalProductRevenue, 2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

            categoryPerformance.add(CategoryPerformanceDto.builder()
                    .category(cat)
                    .unitsSold(units)
                    .revenue(rev)
                    .percentage(percentage)
                    .build());
        }

        return ProductReportResponse.builder()
                .period(range.periodLabel())
                .startDate(range.startDate().toString())
                .endDate(range.endDate().toString())
                .totalProductsSold((long) totalElements)
                .totalUnitsSold(totalUnitsSold)
                .totalProductRevenue(totalProductRevenue.setScale(2, RoundingMode.HALF_UP))
                .products(pagedResponse)
                .categoryPerformance(categoryPerformance)
                .build();
    }

    /**
     * Generate Comprehensive Inventory Report.
     */
    public InventoryReportResponse getInventoryReport(Long shopId) {
        Long totalProducts = productRepository.countAllByShopId(shopId);
        Long totalUnits = productRepository.sumStockByShopId(shopId);
        Long inStock = productRepository.countInStockByShopId(shopId);
        Long lowStock = productRepository.countLowStockByShopId(shopId);
        Long outOfStock = productRepository.countOutOfStockByShopId(shopId);

        BigDecimal retailValuation = productRepository.calculateRetailValuation(shopId);
        if (retailValuation == null) retailValuation = BigDecimal.ZERO;
        retailValuation = retailValuation.setScale(2, RoundingMode.HALF_UP);

        List<Product> lowStockProducts = productRepository.findLowStockProducts(shopId);
        List<Product> outOfStockProducts = productRepository.findOutOfStockProducts(shopId);

        List<InventoryProductResponse> lowStockItems = lowStockProducts.stream()
                .map(InventoryProductResponse::fromEntity)
                .collect(Collectors.toList());

        List<InventoryProductResponse> outOfStockItems = outOfStockProducts.stream()
                .map(InventoryProductResponse::fromEntity)
                .collect(Collectors.toList());

        List<InventoryAdjustment> adjustments = inventoryAdjustmentRepository.findAllByShop_IdOrderByCreatedAtDesc(
                shopId, PageRequest.of(0, 10)
        ).getContent();

        List<InventoryAdjustmentResponse> recentAdjustments = adjustments.stream()
                .map(InventoryAdjustmentResponse::fromEntity)
                .collect(Collectors.toList());

        return InventoryReportResponse.builder()
                .totalProducts(totalProducts != null ? totalProducts : 0L)
                .totalUnitsInStock(totalUnits != null ? totalUnits : 0L)
                .inStockProducts(inStock != null ? inStock : 0L)
                .lowStockProducts(lowStock != null ? lowStock : 0L)
                .outOfStockProducts(outOfStock != null ? outOfStock : 0L)
                .retailValuation(retailValuation)
                .costValuation(null)
                .costValuationAvailable(false)
                .costValuationNote("Product purchase cost / cost price is not tracked in the current catalog schema.")
                .lowStockItems(lowStockItems)
                .outOfStockItems(outOfStockItems)
                .recentAdjustments(recentAdjustments)
                .build();
    }

    /**
     * Generate Profit Report.
     * Documented policy: Cost price is not recorded in Product or SaleItem schemas.
     * We explicitly return status UNAVAILABLE rather than fabricating false profits.
     */
    public ProfitReportResponse getProfitReport(Long shopId, String period, LocalDate customStartDate, LocalDate customEndDate) {
        AnalyticsService.DateRange range = analyticsService.resolveDateRange(period, customStartDate, customEndDate);

        BigDecimal totalRevenue = saleRepository.calculateTotalRevenue(
                shopId, range.startDateTime(), range.endDateTimeExclusive()
        );
        if (totalRevenue == null) totalRevenue = BigDecimal.ZERO;
        totalRevenue = totalRevenue.setScale(2, RoundingMode.HALF_UP);

        return ProfitReportResponse.builder()
                .isAvailable(false)
                .status("UNAVAILABLE")
                .reason("Profit calculations are unavailable because Product purchase cost (costPrice) and historical SaleItem unit costs are not recorded in the schema. Revenue cannot be presented as profit, and zero cost cannot be assumed.")
                .period(range.periodLabel())
                .startDate(range.startDate().toString())
                .endDate(range.endDate().toString())
                .totalRevenue(totalRevenue)
                .totalCost(null)
                .grossProfit(null)
                .profitMarginPercentage(null)
                .requirements(List.of(
                        "Add cost_price column to products table in a future migration",
                        "Capture unit_cost snapshot on sale_items table at checkout time",
                        "Track purchase order and inventory receipt batch costs"
                ))
                .build();
    }

    /**
     * Export Report to CSV with formula injection protection and RFC 4180 escaping.
     */
    public byte[] exportReportToCsv(Long shopId, String type, String period, LocalDate customStartDate, LocalDate customEndDate) {
        if (type == null || type.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Report export type is required (sales, products, inventory)");
        }
        String reportType = type.trim().toLowerCase(Locale.ROOT);

        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (PrintWriter writer = new PrintWriter(new OutputStreamWriter(baos, StandardCharsets.UTF_8))) {
            // Write UTF-8 BOM so Excel opens the CSV with proper UTF-8 character encoding
            writer.print('\uFEFF');

            switch (reportType) {
                case "sales":
                    writeSalesReportCsv(writer, shopId, period, customStartDate, customEndDate);
                    break;
                case "products":
                    writeProductReportCsv(writer, shopId, period, customStartDate, customEndDate);
                    break;
                case "inventory":
                    writeInventoryReportCsv(writer, shopId);
                    break;
                default:
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Unsupported export type: " + type + ". Supported: sales, products, inventory");
            }

            writer.flush();
        }

        return baos.toByteArray();
    }

    private void writeSalesReportCsv(PrintWriter writer, Long shopId, String period, LocalDate startDate, LocalDate endDate) {
        SalesReportResponse report = getSalesReport(shopId, period, startDate, endDate);

        writer.println(escapeCsv("DIGEXA POS - SALES REPORT"));
        writer.println(escapeCsv("Period") + "," + escapeCsv(report.getPeriod()));
        writer.println(escapeCsv("Date Range") + "," + escapeCsv(report.getStartDate() + " to " + report.getEndDate()));
        writer.println(escapeCsv("Total Revenue (LKR)") + "," + escapeCsv(report.getTotalRevenue().toString()));
        writer.println(escapeCsv("Total Transactions") + "," + escapeCsv(report.getTotalTransactions().toString()));
        writer.println(escapeCsv("Average Order Value (LKR)") + "," + escapeCsv(report.getAverageOrderValue().toString()));
        writer.println(escapeCsv("Total Items Sold") + "," + escapeCsv(report.getTotalItemsSold().toString()));
        writer.println();

        // Daily Breakdown
        writer.println(escapeCsv("--- DAILY BREAKDOWN ---"));
        writer.println(escapeCsv("Date") + "," +
                escapeCsv("Transactions") + "," +
                escapeCsv("Items Sold") + "," +
                escapeCsv("Revenue (LKR)") + "," +
                escapeCsv("Average Order Value (LKR)"));

        for (DailySalesBreakdown day : report.getDailyBreakdown()) {
            writer.println(escapeCsv(day.getDate()) + "," +
                    escapeCsv(day.getTransactions().toString()) + "," +
                    escapeCsv(day.getItemsSold().toString()) + "," +
                    escapeCsv(day.getRevenue().toString()) + "," +
                    escapeCsv(day.getAverageOrderValue().toString()));
        }
        writer.println();

        // Payment Methods
        writer.println(escapeCsv("--- PAYMENT METHOD BREAKDOWN ---"));
        writer.println(escapeCsv("Payment Method") + "," +
                escapeCsv("Transactions") + "," +
                escapeCsv("Revenue (LKR)") + "," +
                escapeCsv("Percentage (%)"));

        for (PaymentMethodBreakdown pm : report.getPaymentMethodBreakdown()) {
            writer.println(escapeCsv(pm.getPaymentMethod()) + "," +
                    escapeCsv(pm.getTransactions().toString()) + "," +
                    escapeCsv(pm.getRevenue().toString()) + "," +
                    escapeCsv(pm.getPercentage().toString()));
        }
    }

    private void writeProductReportCsv(PrintWriter writer, Long shopId, String period, LocalDate startDate, LocalDate endDate) {
        ProductReportResponse report = getProductReport(shopId, period, startDate, endDate, 0, 1000, "revenue", "desc");

        writer.println(escapeCsv("DIGEXA POS - PRODUCT PERFORMANCE REPORT"));
        writer.println(escapeCsv("Period") + "," + escapeCsv(report.getPeriod()));
        writer.println(escapeCsv("Date Range") + "," + escapeCsv(report.getStartDate() + " to " + report.getEndDate()));
        writer.println(escapeCsv("Total Products Sold") + "," + escapeCsv(report.getTotalProductsSold().toString()));
        writer.println(escapeCsv("Total Units Sold") + "," + escapeCsv(report.getTotalUnitsSold().toString()));
        writer.println(escapeCsv("Total Product Revenue (LKR)") + "," + escapeCsv(report.getTotalProductRevenue().toString()));
        writer.println();

        // Products table
        writer.println(escapeCsv("--- PRODUCT PERFORMANCE RANKING ---"));
        writer.println(escapeCsv("Product ID") + "," +
                escapeCsv("Product Name") + "," +
                escapeCsv("Category") + "," +
                escapeCsv("Units Sold") + "," +
                escapeCsv("Revenue (LKR)") + "," +
                escapeCsv("Average Selling Price (LKR)") + "," +
                escapeCsv("Current Stock"));

        for (ProductPerformanceDto p : report.getProducts().getContent()) {
            writer.println(escapeCsv(p.getProductId() != null ? p.getProductId().toString() : "—") + "," +
                    escapeCsv(p.getProductName()) + "," +
                    escapeCsv(p.getCategory()) + "," +
                    escapeCsv(p.getUnitsSold().toString()) + "," +
                    escapeCsv(p.getRevenue().toString()) + "," +
                    escapeCsv(p.getAveragePrice().toString()) + "," +
                    escapeCsv(p.getCurrentStock() != null ? p.getCurrentStock().toString() : "—"));
        }
        writer.println();

        // Category performance
        writer.println(escapeCsv("--- CATEGORY PERFORMANCE ---"));
        writer.println(escapeCsv("Category") + "," +
                escapeCsv("Units Sold") + "," +
                escapeCsv("Revenue (LKR)") + "," +
                escapeCsv("Revenue Share (%)"));

        for (CategoryPerformanceDto cat : report.getCategoryPerformance()) {
            writer.println(escapeCsv(cat.getCategory()) + "," +
                    escapeCsv(cat.getUnitsSold().toString()) + "," +
                    escapeCsv(cat.getRevenue().toString()) + "," +
                    escapeCsv(cat.getPercentage().toString()));
        }
    }

    private void writeInventoryReportCsv(PrintWriter writer, Long shopId) {
        InventoryReportResponse report = getInventoryReport(shopId);

        writer.println(escapeCsv("DIGEXA POS - INVENTORY REPORT"));
        writer.println(escapeCsv("Generated At") + "," + escapeCsv(LocalDate.now(AnalyticsService.SHOP_TIMEZONE).toString()));
        writer.println(escapeCsv("Total Products") + "," + escapeCsv(report.getTotalProducts().toString()));
        writer.println(escapeCsv("Total Units In Stock") + "," + escapeCsv(report.getTotalUnitsInStock().toString()));
        writer.println(escapeCsv("In Stock Products") + "," + escapeCsv(report.getInStockProducts().toString()));
        writer.println(escapeCsv("Low Stock Products") + "," + escapeCsv(report.getLowStockProducts().toString()));
        writer.println(escapeCsv("Out of Stock Products") + "," + escapeCsv(report.getOutOfStockProducts().toString()));
        writer.println(escapeCsv("Retail Valuation (LKR)") + "," + escapeCsv(report.getRetailValuation().toString()));
        writer.println(escapeCsv("Cost Valuation") + "," + escapeCsv("UNAVAILABLE (Cost price not tracked in schema)"));
        writer.println();

        // Low stock items
        writer.println(escapeCsv("--- LOW STOCK PRODUCTS (Threshold Reached) ---"));
        writer.println(escapeCsv("Product ID") + "," +
                escapeCsv("Product Name") + "," +
                escapeCsv("Current Stock") + "," +
                escapeCsv("Threshold") + "," +
                escapeCsv("Selling Price (LKR)"));

        for (InventoryProductResponse p : report.getLowStockItems()) {
            writer.println(escapeCsv(p.getProductId().toString()) + "," +
                    escapeCsv(p.getProductName()) + "," +
                    escapeCsv(String.valueOf(p.getStockQuantity())) + "," +
                    escapeCsv(String.valueOf(p.getLowStockThreshold())) + "," +
                    escapeCsv(String.valueOf(p.getSellingPrice())));
        }
        writer.println();

        // Out of stock items
        writer.println(escapeCsv("--- OUT OF STOCK PRODUCTS ---"));
        writer.println(escapeCsv("Product ID") + "," +
                escapeCsv("Product Name") + "," +
                escapeCsv("Current Stock") + "," +
                escapeCsv("Threshold") + "," +
                escapeCsv("Selling Price (LKR)"));

        for (InventoryProductResponse p : report.getOutOfStockItems()) {
            writer.println(escapeCsv(p.getProductId().toString()) + "," +
                    escapeCsv(p.getProductName()) + "," +
                    escapeCsv(String.valueOf(p.getStockQuantity())) + "," +
                    escapeCsv(String.valueOf(p.getLowStockThreshold())) + "," +
                    escapeCsv(String.valueOf(p.getSellingPrice())));
        }
    }

    /**
     * CSV cell formatting and CSV Injection (Formula Injection) mitigation.
     * If a cell begins with '=', '+', '-', '@', '\t', or '\r', an apostrophe is prepended.
     */
    public String escapeCsv(String input) {
        if (input == null) {
            return "";
        }
        String sanitized = input;
        if (sanitized.startsWith("=") || sanitized.startsWith("+") ||
            sanitized.startsWith("-") || sanitized.startsWith("@") ||
            sanitized.startsWith("\t") || sanitized.startsWith("\r")) {
            sanitized = "'" + sanitized;
        }

        if (sanitized.contains("\"") || sanitized.contains(",") || sanitized.contains("\n") || sanitized.contains("\r")) {
            return "\"" + sanitized.replace("\"", "\"\"") + "\"";
        }
        return sanitized;
    }
}

