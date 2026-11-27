export interface LoginRequest {
  email: string
  password: string
}

export interface LoginResponse {
  userId: number
  shopId: number | null
  fullName: string
  email: string
  role: string
  mustChangePassword?: boolean
  message: string
  accessToken: string
  tokenType: string
}

export interface TestAuthResponse {
  status: string
  message: string
  userId: number
  email: string
  role: string
}

export interface AuthUser {
  userId: number
  shopId: number | null
  fullName: string
  email: string
  role: string
  mustChangePassword?: boolean
}

export interface ShopRegistrationRequest {
  shopName: string
  ownerFullName: string
  email: string
  phone?: string
  password: string
  confirmPassword: string
}

export interface ShopRegistrationResponse {
  shopId: number
  ownerId: number
  shopName: string
  email: string
  message: string
}

export interface ProductRequest {
  name: string
  description?: string
  price: number
  category?: string
  imageUrl?: string
  stock?: number
}

export interface ProductResponse {
  id: number
  name: string
  description?: string
  price: number
  category?: string
  imageUrl?: string
  stock: number
  shopId: number
}

export interface SaleItemRequest {
  productId: number
  quantity: number
}

export interface SaleRequest {
  items: SaleItemRequest[]
  customerId?: number
  customerName?: string
  customerPhone?: string
  paymentMethod: 'CASH' | 'CARD'
  discountType: 'NONE' | 'PERCENT' | 'FIXED'
  discountValue?: number
  amountTendered?: number
  notes?: string
  idempotencyKey?: string
}

export interface SaleItemResponse {
  id: number
  productId: number | null
  productName: string
  unitPrice: number
  quantity: number
  subtotal: number
}

export interface SaleResponse {
  id: number
  receiptNumber: string
  idempotencyKey?: string
  shopId: number
  cashierId: number
  cashierName?: string
  customerId?: number
  customerName?: string
  customerPhone?: string
  status: string
  paymentMethod: 'CASH' | 'CARD'
  subtotal: number
  discountType: string
  discountValue: number
  discountAmount: number
  taxAmount: number
  totalAmount: number
  amountTendered?: number
  changeAmount: number
  notes?: string
  createdAt: string
  itemCount?: number
  items: SaleItemResponse[]
}

export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface SalesSummaryResponse {
  totalSales: number
  totalRevenue: number
  averageSale: number
}

export type SalesPeriod = 'today' | 'yesterday' | 'last7days' | 'last30days' | 'custom'

export interface SalesFilterParams {
  page?: number
  size?: number
  query?: string
  startDate?: string
  endDate?: string
  paymentMethod?: 'CASH' | 'CARD' | ''
  status?: string
  sortBy?: 'createdAt' | 'totalAmount'
  sortDir?: 'asc' | 'desc'
}

export type AnalyticsPeriod = 'today' | 'yesterday' | 'last7days' | 'last30days' | 'this_month' | 'custom'

export interface AnalyticsOverviewResponse {
  totalRevenue: number
  totalTransactions: number
  itemsSold: number
  averageTransactionValue: number
  period: string
  startDate: string
  endDate: string
}

export interface DailyRevenueTrend {
  date: string
  revenue: number
  transactionCount: number
  itemsSold: number
}

export interface TopProductResponse {
  productId: number | null
  productName: string
  category: string
  quantitySold: number
  totalRevenue: number
}

export interface AnalyticsFilterParams {
  period?: AnalyticsPeriod | string
  startDate?: string
  endDate?: string
  limit?: number
}

// =============================================================================
// Inventory Management Types (Step 50A/50B)
// =============================================================================

export type InventoryStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'

export type StockAdjustmentReason =
  | 'STOCK_RECEIVED'
  | 'DAMAGED'
  | 'EXPIRED'
  | 'MANUAL_CORRECTION'

export interface InventoryOverviewResponse {
  totalProducts: number
  totalUnitsInStock: number
  inStockProducts: number
  lowStockProducts: number
  outOfStockProducts: number
}

export interface InventoryProductResponse {
  productId: number
  productName: string
  category?: string
  stockQuantity: number
  lowStockThreshold: number
  inventoryStatus: InventoryStatus
  sellingPrice: number
}

export interface StockAdjustmentRequest {
  adjustment: number
  reason: StockAdjustmentReason
  note?: string
}

export interface UpdateThresholdRequest {
  lowStockThreshold: number
}

export interface InventoryAdjustmentResponse {
  id: number
  productId: number | null
  productName: string
  userId: number | null
  userFullName: string
  adjustmentQuantity: number
  previousQuantity: number
  newQuantity: number
  reason: StockAdjustmentReason | string
  note?: string
  createdAt: string
}

export interface InventoryProductsFilterParams {
  status?: InventoryStatus | ''
  query?: string
  category?: string
}

export interface InventoryAdjustmentsFilterParams {
  productId?: number
  page?: number
  size?: number
}

// =============================================================================
// Customers Management Types (Step 52A/52B)
// =============================================================================

export interface CustomerRequest {
  name: string
  phone?: string
  email?: string
  address?: string
  notes?: string
}

export interface CustomerResponse {
  id: number
  shopId: number
  name: string
  phone?: string
  email?: string
  address?: string
  notes?: string
  isDeleted: boolean
  createdAt: string
  updatedAt: string
  totalOrders?: number
  totalSpent?: number
}

export interface CustomerStatsResponse {
  totalOrders: number
  totalSpent: number
  averageOrderValue: number
  lastPurchaseDate?: string | null
}

export interface CustomerFilterParams {
  page?: number
  size?: number
  query?: string
  sortBy?: 'name' | 'createdAt' | 'updatedAt'
  sortDir?: 'asc' | 'desc'
}

// =============================================================================
// Reports & Insights Types (Step 54A/54B)
// =============================================================================

export type ReportPeriod =
  | 'today'
  | 'yesterday'
  | 'last7days'
  | 'last30days'
  | 'this_month'
  | 'custom'

export interface DailySalesBreakdown {
  date: string
  transactions: number
  itemsSold: number
  revenue: number
  averageOrderValue: number
}

export interface PaymentMethodBreakdown {
  paymentMethod: string
  transactions: number
  revenue: number
  percentage: number
}

export interface SalesReportResponse {
  period: string
  startDate: string
  endDate: string
  totalRevenue: number
  totalTransactions: number
  averageOrderValue: number
  totalItemsSold: number
  dailyBreakdown: DailySalesBreakdown[]
  paymentMethodBreakdown: PaymentMethodBreakdown[]
}

export interface ProductPerformanceDto {
  productId: number | null
  productName: string
  category: string
  unitsSold: number
  revenue: number
  averagePrice: number
  currentStock: number | null
}

export interface CategoryPerformanceDto {
  category: string
  unitsSold: number
  revenue: number
  percentage: number
}

export interface ProductReportResponse {
  period: string
  startDate: string
  endDate: string
  totalProductsSold: number
  totalUnitsSold: number
  totalProductRevenue: number
  products: PageResponse<ProductPerformanceDto>
  categoryPerformance: CategoryPerformanceDto[]
}

export interface InventoryReportResponse {
  totalProducts: number
  totalUnitsInStock: number
  inStockProducts: number
  lowStockProducts: number
  outOfStockProducts: number
  retailValuation: number
  costValuation: number | null
  costValuationAvailable: boolean
  costValuationNote: string
  lowStockItems: InventoryProductResponse[]
  outOfStockItems: InventoryProductResponse[]
  recentAdjustments: InventoryAdjustmentResponse[]
}

export interface ProfitReportResponse {
  isAvailable: boolean
  status: string
  reason: string
  period: string
  startDate: string
  endDate: string
  totalRevenue: number
  totalCost: number | null
  grossProfit: number | null
  profitMarginPercentage: number | null
  requirements: string[]
}

export interface ReportFilterParams {
  period?: ReportPeriod | string
  startDate?: string
  endDate?: string
}

export interface ProductReportFilterParams extends ReportFilterParams {
  page?: number
  size?: number
  sortBy?: 'revenue' | 'unitsSold' | 'name'
  sortDir?: 'asc' | 'desc'
}

export type ReportExportType = 'sales' | 'products' | 'inventory'

// =============================================================================
// Settings & Shop Profile Types (Step 56A/56B)
// =============================================================================

export interface ShopProfileResponse {
  id: number
  name: string
  email: string
  phone?: string | null
  address?: string | null
  logoUrl?: string | null
  plan: string
  createdAt?: string | null
  updatedAt?: string | null
}

export interface UpdateShopProfileRequest {
  name: string
  email: string
  phone?: string
  address?: string
}

export interface ShopLogoResponse {
  message: string
  logoUrl: string | null
}

// =============================================================================
// My Profile & Account Security Types (Step 56C-A/56C-B)
// =============================================================================

export interface UserProfileResponse {
  id: number
  fullName: string
  email: string
  role: string
  shopId: number | null
  profilePhotoUrl?: string | null
  hasProfilePhoto: boolean
  mustChangePassword?: boolean
  createdAt?: string | null
  updatedAt?: string | null
  accessToken?: string | null
  tokenType?: string | null
}

export interface UpdateUserProfileRequest {
  fullName: string
  email: string
}

export interface UserPhotoResponse {
  message: string
  profilePhotoUrl: string | null
  hasProfilePhoto: boolean
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

// =============================================================================
// Staff Management Types (Step 57A/57B)
// =============================================================================

export interface StaffMemberResponse {
  id: number
  fullName: string
  email: string
  role: string
  active: boolean
  status: string
  mustChangePassword: boolean
  createdAt?: string | null
  updatedAt?: string | null
}

export interface CreateStaffRequest {
  fullName: string
  email: string
  password: string
}

export interface UpdateStaffRequest {
  fullName: string
  email: string
}

export interface UpdateStaffStatusRequest {
  active: boolean
}

export interface ResetStaffPasswordRequest {
  newPassword: string
}

export interface ResetStaffPasswordResponse {
  message: string
  mustChangePassword: boolean
}








