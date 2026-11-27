import type {
  LoginRequest,
  LoginResponse,
  TestAuthResponse,
  AuthUser,
  ShopRegistrationRequest,
  ShopRegistrationResponse,
  ProductRequest,
  ProductResponse,
  SaleRequest,
  SaleResponse,
  PageResponse,
  SalesSummaryResponse,
  SalesFilterParams,
  AnalyticsFilterParams,
  AnalyticsOverviewResponse,
  DailyRevenueTrend,
  TopProductResponse,
  InventoryOverviewResponse,
  InventoryProductResponse,
  StockAdjustmentRequest,
  UpdateThresholdRequest,
  InventoryAdjustmentResponse,
  InventoryProductsFilterParams,
  InventoryAdjustmentsFilterParams,
  CustomerRequest,
  CustomerResponse,
  CustomerStatsResponse,
  CustomerFilterParams,
  SalesReportResponse,
  ProductReportResponse,
  InventoryReportResponse,
  ProfitReportResponse,
  ReportFilterParams,
  ProductReportFilterParams,
  ReportExportType,
  ShopProfileResponse,
  UpdateShopProfileRequest,
  ShopLogoResponse,
  UserProfileResponse,
  UpdateUserProfileRequest,
  UserPhotoResponse,
  ChangePasswordRequest,
  StaffMemberResponse,
  CreateStaffRequest,
  UpdateStaffRequest,
  UpdateStaffStatusRequest,
  ResetStaffPasswordRequest,
  ResetStaffPasswordResponse,
} from './types'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8081').replace(/\/+$/, '')

/**
 * In-memory token and user store.
 * Strictly held in memory for this session; not stored in localStorage or sessionStorage.
 */
let inMemoryAccessToken: string | null = null
let inMemoryUser: AuthUser | null = null

export const getAccessToken = (): string | null => inMemoryAccessToken

export const setAccessToken = (token: string | null): void => {
  inMemoryAccessToken = token
}

export const getAuthUser = (): AuthUser | null => inMemoryUser

export const setAuthUser = (user: AuthUser | null): void => {
  inMemoryUser = user
}

export const clearAuth = (): void => {
  inMemoryAccessToken = null
  inMemoryUser = null
}

export class ApiError extends Error {
  status: number
  fieldErrors?: Record<string, string>

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

async function parseApiError(response: Response, fallbackPrefix = 'Request failed'): Promise<ApiError> {
  let errorMessage = `${fallbackPrefix} with status ${response.status}`
  let fieldErrors: Record<string, string> | undefined

  try {
    const errorData = await response.json()
    if (errorData && typeof errorData === 'object') {
      if (typeof errorData.error === 'string') {
        errorMessage = errorData.error
      } else if (typeof errorData.message === 'string') {
        errorMessage = errorData.message
      } else {
        fieldErrors = errorData as Record<string, string>
        const firstKey = Object.keys(fieldErrors)[0]
        if (firstKey && typeof fieldErrors[firstKey] === 'string') {
          errorMessage = fieldErrors[firstKey]
        }
      }
    }
  } catch {
    // Non-JSON error body fallback
  }

  return new ApiError(errorMessage, response.status, fieldErrors)
}

/**
 * Reusable HTTP client with error handling and Authorization header injection.
 */
export async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  }

  // Inject in-memory Bearer token if not explicitly provided and available
  if (!headers['Authorization'] && inMemoryAccessToken) {
    headers['Authorization'] = `Bearer ${inMemoryAccessToken}`
  }

  let response: Response
  try {
    response = await fetch(url, {
      ...options,
      headers,
    })
  } catch {
    throw new ApiError(
      `Unable to connect to POS server (${API_BASE_URL}). Please verify that the backend is running.`,
      0
    )
  }

  if (!response.ok) {
    throw await parseApiError(response)
  }

  if (response.status === 204) {
    return null as T
  }

  // Parse JSON response
  return (await response.json()) as T
}

export const authApi = {
  /**
   * Authenticate user with work email and password.
   */
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const response = await apiRequest<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    })

    if (response.accessToken) {
      setAccessToken(response.accessToken)
      setAuthUser({
        userId: response.userId,
        shopId: response.shopId,
        fullName: response.fullName,
        email: response.email,
        role: response.role,
        mustChangePassword: Boolean(response.mustChangePassword),
      })
    }

    return response
  },

  /**
   * Register a new shop and merchant account.
   */
  async register(data: ShopRegistrationRequest): Promise<ShopRegistrationResponse> {
    return apiRequest<ShopRegistrationResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  /**
   * Protected test endpoint to verify Bearer token authentication.
   */
  async testAuth(tokenOverride?: string): Promise<TestAuthResponse> {
    const token = tokenOverride || inMemoryAccessToken
    if (!token) {
      throw new ApiError('No authentication token available to verify.', 401)
    }

    return apiRequest<TestAuthResponse>('/api/test', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
  },

  /**
   * Clear in-memory credentials.
   */
  logout(): void {
    clearAuth()
  },
}

export const productApi = {
  /**
   * List all products for the authenticated shop.
   * Supports server-side search and category filtering.
   */
  async getAll(params?: { search?: string; category?: string }): Promise<ProductResponse[]> {
    const query = new URLSearchParams()
    if (params?.search && params.search.trim()) {
      query.set('search', params.search.trim())
    }
    if (params?.category && params.category.trim() && params.category.toLowerCase() !== 'all') {
      query.set('category', params.category.trim())
    }
    const qs = query.toString() ? `?${query.toString()}` : ''
    return apiRequest<ProductResponse[]>(`/api/products${qs}`, {
      method: 'GET',
    })
  },

  /**
   * Get single product by ID (scoped to authenticated shop).
   */
  async getById(id: number): Promise<ProductResponse> {
    return apiRequest<ProductResponse>(`/api/products/${id}`, {
      method: 'GET',
    })
  },

  /**
   * Create a new product. Shop is automatically assigned server-side.
   */
  async create(data: ProductRequest): Promise<ProductResponse> {
    return apiRequest<ProductResponse>('/api/products', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  /**
   * Update an existing product. Only permitted fields are modified.
   */
  async update(id: number, data: ProductRequest): Promise<ProductResponse> {
    return apiRequest<ProductResponse>(`/api/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  /**
   * Delete a product by ID.
   */
  async delete(id: number): Promise<void> {
    await apiRequest<void>(`/api/products/${id}`, {
      method: 'DELETE',
    })
  },
}

export const saleApi = {
  /**
   * Process a checkout sale with atomic stock deduction and multi-tenant isolation.
   */
  async create(data: SaleRequest): Promise<SaleResponse> {
    return apiRequest<SaleResponse>('/api/sales', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  /**
   * Retrieve all sales for the authenticated shop.
   */
  async getAll(): Promise<SaleResponse[]> {
    return apiRequest<SaleResponse[]>('/api/sales', {
      method: 'GET',
    })
  },

  /**
   * Retrieve paginated and filtered sales for the authenticated shop.
   */
  async getPaged(params?: SalesFilterParams): Promise<PageResponse<SaleResponse>> {
    return apiRequest<PageResponse<SaleResponse>>(`/api/sales${buildSalesQuery(params)}`, {
      method: 'GET',
    })
  },

  /**
   * Retrieve aggregated sales summary for the current filters.
   */
  async getSummary(params?: SalesFilterParams): Promise<SalesSummaryResponse> {
    const searchParams = new URLSearchParams()
    if (params?.query && params.query.trim()) searchParams.append('query', params.query.trim())
    if (params?.startDate) searchParams.append('startDate', params.startDate)
    if (params?.endDate) searchParams.append('endDate', params.endDate)
    if (params?.paymentMethod && params.paymentMethod.toUpperCase() !== 'ALL') {
      searchParams.append('paymentMethod', params.paymentMethod.toUpperCase())
    }
    if (params?.status && params.status.toUpperCase() !== 'ALL') {
      searchParams.append('status', params.status.toUpperCase())
    }
    const qs = searchParams.toString()
    return apiRequest<SalesSummaryResponse>(`/api/sales/summary${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    })
  },

  /**
   * Retrieve a specific sale by ID, strictly scoped to the authenticated shop.
   */
  async getById(id: number): Promise<SaleResponse> {
    return apiRequest<SaleResponse>(`/api/sales/${id}`, {
      method: 'GET',
    })
  },
}

function buildSalesQuery(params?: SalesFilterParams): string {
  if (!params) return ''
  const searchParams = new URLSearchParams()
  if (params.page !== undefined) searchParams.append('page', params.page.toString())
  if (params.size !== undefined) searchParams.append('size', params.size.toString())
  if (params.query && params.query.trim()) searchParams.append('query', params.query.trim())
  if (params.startDate) searchParams.append('startDate', params.startDate)
  if (params.endDate) searchParams.append('endDate', params.endDate)
  if (params.paymentMethod && params.paymentMethod.toUpperCase() !== 'ALL') {
    searchParams.append('paymentMethod', params.paymentMethod.toUpperCase())
  }
  if (params.status && params.status.toUpperCase() !== 'ALL') {
    searchParams.append('status', params.status.toUpperCase())
  }
  if (params.sortBy) searchParams.append('sortBy', params.sortBy)
  if (params.sortDir) searchParams.append('sortDir', params.sortDir)
  const qs = searchParams.toString()
  return qs ? `?${qs}` : ''
}

function buildAnalyticsQuery(params?: AnalyticsFilterParams): string {
  if (!params) return ''
  const searchParams = new URLSearchParams()
  if (params.period) searchParams.append('period', params.period)
  if (params.startDate) searchParams.append('startDate', params.startDate)
  if (params.endDate) searchParams.append('endDate', params.endDate)
  if (params.limit !== undefined) searchParams.append('limit', params.limit.toString())
  const qs = searchParams.toString()
  return qs ? `?${qs}` : ''
}

export const analyticsApi = {
  /**
   * Get KPI overview metrics (total revenue, transactions, items sold, ATV).
   */
  async getOverview(params?: AnalyticsFilterParams): Promise<AnalyticsOverviewResponse> {
    return apiRequest<AnalyticsOverviewResponse>(`/api/analytics/overview${buildAnalyticsQuery(params)}`, {
      method: 'GET',
    })
  },

  /**
   * Get daily revenue trend for timeline chart.
   */
  async getRevenueTrend(params?: AnalyticsFilterParams): Promise<DailyRevenueTrend[]> {
    return apiRequest<DailyRevenueTrend[]>(`/api/analytics/revenue-trend${buildAnalyticsQuery(params)}`, {
      method: 'GET',
    })
  },

  /**
   * Get top best-selling products by quantity and revenue.
   */
  async getTopProducts(params?: AnalyticsFilterParams): Promise<TopProductResponse[]> {
    return apiRequest<TopProductResponse[]>(`/api/analytics/top-products${buildAnalyticsQuery(params)}`, {
      method: 'GET',
    })
  },
}

export const inventoryApi = {
  /**
   * Get inventory overview KPI metrics (total products, units, in stock, low stock, out of stock).
   */
  async getOverview(): Promise<InventoryOverviewResponse> {
    return apiRequest<InventoryOverviewResponse>('/api/inventory/overview', {
      method: 'GET',
    })
  },

  /**
   * Get products with inventory status, threshold, and optional status/search/category filtering.
   */
  async getProducts(params?: InventoryProductsFilterParams): Promise<InventoryProductResponse[]> {
    const searchParams = new URLSearchParams()
    if (params?.status) searchParams.append('status', params.status)
    if (params?.query && params.query.trim()) searchParams.append('query', params.query.trim())
    if (params?.category && params.category.trim()) searchParams.append('category', params.category.trim())
    const qs = searchParams.toString()
    return apiRequest<InventoryProductResponse[]>(`/api/inventory/products${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    })
  },

  /**
   * Concurrency-safe atomic stock adjustment with audit logging.
   */
  async adjustStock(productId: number, data: StockAdjustmentRequest): Promise<InventoryProductResponse> {
    return apiRequest<InventoryProductResponse>(`/api/inventory/products/${productId}/stock`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
  },

  /**
   * Update product low-stock threshold.
   */
  async updateThreshold(productId: number, data: UpdateThresholdRequest): Promise<InventoryProductResponse> {
    return apiRequest<InventoryProductResponse>(`/api/inventory/products/${productId}/threshold`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
  },

  /**
   * Get inventory adjustment history with optional product filter and pagination.
   */
  async getAdjustments(params?: InventoryAdjustmentsFilterParams): Promise<InventoryAdjustmentResponse[]> {
    const searchParams = new URLSearchParams()
    if (params?.productId !== undefined) searchParams.append('productId', params.productId.toString())
    if (params?.page !== undefined) searchParams.append('page', params.page.toString())
    if (params?.size !== undefined) searchParams.append('size', params.size.toString())
    const qs = searchParams.toString()
    return apiRequest<InventoryAdjustmentResponse[]>(`/api/inventory/adjustments${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    })
  },
}

export const customerApi = {
  /**
   * Search and retrieve paginated customer list for the authenticated shop.
   */
  async getAll(params?: CustomerFilterParams): Promise<PageResponse<CustomerResponse>> {
    const searchParams = new URLSearchParams()
    if (params?.page !== undefined) searchParams.append('page', params.page.toString())
    if (params?.size !== undefined) searchParams.append('size', params.size.toString())
    if (params?.query && params.query.trim()) searchParams.append('query', params.query.trim())
    if (params?.sortBy) searchParams.append('sortBy', params.sortBy)
    if (params?.sortDir) searchParams.append('sortDir', params.sortDir)
    const qs = searchParams.toString()
    return apiRequest<PageResponse<CustomerResponse>>(`/api/customers${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    })
  },

  /**
   * Retrieve single customer details by ID (tenant isolated).
   */
  async getById(id: number): Promise<CustomerResponse> {
    return apiRequest<CustomerResponse>(`/api/customers/${id}`, {
      method: 'GET',
    })
  },

  /**
   * Create a new customer for the authenticated shop.
   */
  async create(data: CustomerRequest): Promise<CustomerResponse> {
    return apiRequest<CustomerResponse>('/api/customers', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  /**
   * Update customer details.
   */
  async update(id: number, data: CustomerRequest): Promise<CustomerResponse> {
    return apiRequest<CustomerResponse>(`/api/customers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  /**
   * Soft-delete customer so historical sales and receipts remain preserved.
   */
  async archive(id: number): Promise<void> {
    await apiRequest<void>(`/api/customers/${id}`, {
      method: 'DELETE',
    })
  },

  /**
   * Retrieve paginated purchase history for a customer.
   */
  async getSales(id: number, page = 0, size = 10): Promise<PageResponse<SaleResponse>> {
    return apiRequest<PageResponse<SaleResponse>>(`/api/customers/${id}/sales?page=${page}&size=${size}`, {
      method: 'GET',
    })
  },

  /**
   * Retrieve aggregated purchase stats for a customer.
   */
  async getStats(id: number): Promise<CustomerStatsResponse> {
    return apiRequest<CustomerStatsResponse>(`/api/customers/${id}/stats`, {
      method: 'GET',
    })
  },
}

// =============================================================================
// Reports API (Step 54A/54B)
// =============================================================================

export const reportsApi = {
  /**
   * Comprehensive sales report with daily and payment breakdown (OWNER only).
   */
  async getSalesReport(params?: ReportFilterParams): Promise<SalesReportResponse> {
    const searchParams = new URLSearchParams()
    if (params?.period) searchParams.append('period', params.period)
    if (params?.startDate) searchParams.append('startDate', params.startDate)
    if (params?.endDate) searchParams.append('endDate', params.endDate)
    const qs = searchParams.toString()
    return apiRequest<SalesReportResponse>(`/api/reports/sales${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    })
  },

  /**
   * Product performance ranking, units sold, and category breakdown.
   */
  async getProductReport(params?: ProductReportFilterParams): Promise<ProductReportResponse> {
    const searchParams = new URLSearchParams()
    if (params?.period) searchParams.append('period', params.period)
    if (params?.startDate) searchParams.append('startDate', params.startDate)
    if (params?.endDate) searchParams.append('endDate', params.endDate)
    if (params?.page !== undefined) searchParams.append('page', params.page.toString())
    if (params?.size !== undefined) searchParams.append('size', params.size.toString())
    if (params?.sortBy) searchParams.append('sortBy', params.sortBy)
    if (params?.sortDir) searchParams.append('sortDir', params.sortDir)
    const qs = searchParams.toString()
    return apiRequest<ProductReportResponse>(`/api/reports/products${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    })
  },

  /**
   * Inventory stock counts, valuations, and low/out-of-stock items.
   */
  async getInventoryReport(): Promise<InventoryReportResponse> {
    return apiRequest<InventoryReportResponse>('/api/reports/inventory', {
      method: 'GET',
    })
  },

  /**
   * Profit report (status UNAVAILABLE - cost price schema policy).
   */
  async getProfitReport(params?: ReportFilterParams): Promise<ProfitReportResponse> {
    const searchParams = new URLSearchParams()
    if (params?.period) searchParams.append('period', params.period)
    if (params?.startDate) searchParams.append('startDate', params.startDate)
    if (params?.endDate) searchParams.append('endDate', params.endDate)
    const qs = searchParams.toString()
    return apiRequest<ProfitReportResponse>(`/api/reports/profit${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    })
  },

  /**
   * Authenticated CSV export with formula injection mitigation.
   * Downloads via Blob; does not expose JWT token in URLs.
   */
  async exportReport(params: {
    type: ReportExportType
    period?: string
    startDate?: string
    endDate?: string
  }): Promise<{ blob: Blob; filename: string }> {
    const searchParams = new URLSearchParams()
    searchParams.append('type', params.type)
    if (params.period) searchParams.append('period', params.period)
    if (params.startDate) searchParams.append('startDate', params.startDate)
    if (params.endDate) searchParams.append('endDate', params.endDate)

    const url = `${API_BASE_URL}/api/reports/export?${searchParams.toString()}`
    const token = getAccessToken()
    const headers: Record<string, string> = {}
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const response = await fetch(url, { headers })
    if (!response.ok) {
      let msg = `Export failed with status ${response.status}`
      try {
        const parsed = await response.json()
        if (parsed.message) msg = parsed.message
      } catch {
        // fallback
      }
      throw new ApiError(msg, response.status)
    }

    // Safely extract filename from Content-Disposition
    const disposition = response.headers.get('content-disposition')
    let filename = `digexa-${params.type}-report.csv`
    if (disposition) {
      const match = disposition.match(/filename="?([^";]+)"?/i)
      if (match && match[1]) {
        filename = match[1].trim()
      }
    }

    const blob = await response.blob()
    return { blob, filename }
  },
}

// =============================================================================
// Settings & Shop Profile API (Step 56A/56B)
// =============================================================================

async function uploadMultipartFile<T>(
  endpoint: string,
  file: File,
  fallbackErrorPrefix: string
): Promise<T> {
  const formData = new FormData()
  formData.append('file', file)

  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`
  const headers: Record<string, string> = {}
  if (inMemoryAccessToken) {
    headers['Authorization'] = `Bearer ${inMemoryAccessToken}`
  }

  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
    })
  } catch {
    throw new ApiError(
      `Unable to connect to POS server (${API_BASE_URL}). Please verify that the backend is running.`,
      0
    )
  }

  if (!response.ok) {
    throw await parseApiError(response, fallbackErrorPrefix)
  }

  return (await response.json()) as T
}

async function fetchAuthenticatedImageBlobUrl(endpoint: string): Promise<string | null> {
  if (!inMemoryAccessToken) return null

  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${inMemoryAccessToken}`,
      },
      cache: 'no-store',
    })

    if (!response.ok) {
      return null
    }

    const blob = await response.blob()
    if (blob.size === 0) return null
    return window.URL.createObjectURL(blob)
  } catch {
    return null
  }
}

export const shopApi = {
  /**
   * Retrieve the authenticated user's shop profile.
   */
  async getProfile(): Promise<ShopProfileResponse> {
    return apiRequest<ShopProfileResponse>('/api/shops/profile', {
      method: 'GET',
    })
  },

  /**
   * Update shop profile details (OWNER only).
   */
  async updateProfile(data: UpdateShopProfileRequest): Promise<ShopProfileResponse> {
    return apiRequest<ShopProfileResponse>('/api/shops/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  /**
   * Upload or replace the shop logo image (PNG, JPEG, WebP <= 2 MB, OWNER only).
   */
  async uploadLogo(file: File): Promise<ShopLogoResponse> {
    return uploadMultipartFile<ShopLogoResponse>('/api/shops/logo', file, 'Logo upload failed')
  },

  /**
   * Remove the current shop logo (OWNER only).
   */
  async removeLogo(): Promise<ShopLogoResponse> {
    return apiRequest<ShopLogoResponse>('/api/shops/logo', {
      method: 'DELETE',
    })
  },

  /**
   * Fetch the authenticated shop's logo via Bearer auth without exposing JWT or shopId in URLs.
   * Uses cache: 'no-store' so replaced logos refresh immediately.
   * Returns a Blob ObjectURL on success, or null if not found / unavailable.
   */
  async fetchLogoBlobUrl(): Promise<string | null> {
    return fetchAuthenticatedImageBlobUrl('/api/shops/logo')
  },
}

// =============================================================================
// My Profile & Account Security API (Step 56C-A/56C-B)
// =============================================================================

export const userProfileApi = {
  /**
   * Retrieve the authenticated user's own profile (OWNER or CASHIER).
   */
  async getMyProfile(): Promise<UserProfileResponse> {
    return apiRequest<UserProfileResponse>('/api/users/me', {
      method: 'GET',
    })
  },

  /**
   * Update the authenticated user's fullName and email.
   * Returns a refreshed accessToken when email changes.
   */
  async updateMyProfile(data: UpdateUserProfileRequest): Promise<UserProfileResponse> {
    return apiRequest<UserProfileResponse>('/api/users/me', {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  /**
   * Upload or replace the authenticated user's profile photo (PNG, JPEG, WebP <= 2 MB).
   */
  async uploadPhoto(file: File): Promise<UserPhotoResponse> {
    return uploadMultipartFile<UserPhotoResponse>('/api/users/me/photo', file, 'Photo upload failed')
  },

  /**
   * Remove the authenticated user's profile photo.
   */
  async removePhoto(): Promise<UserPhotoResponse> {
    return apiRequest<UserPhotoResponse>('/api/users/me/photo', {
      method: 'DELETE',
    })
  },

  /**
   * Fetch the authenticated user's photo via Bearer auth without exposing JWT in URLs.
   * Uses cache: 'no-store' so replaced photos refresh immediately.
   */
  async fetchPhotoBlobUrl(): Promise<string | null> {
    return fetchAuthenticatedImageBlobUrl('/api/users/me/photo')
  },

  /**
   * Change the authenticated user's own password.
   */
  async changePassword(data: ChangePasswordRequest): Promise<{ message: string }> {
    return apiRequest<{ message: string }>('/api/users/me/password', {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },
}

// =============================================================================
// Staff Management API (Step 57A/57B — OWNER only)
// =============================================================================

export const staffApi = {
  /**
   * List CASHIER accounts belonging strictly to the authenticated OWNER's shop.
   */
  async getAll(): Promise<StaffMemberResponse[]> {
    return apiRequest<StaffMemberResponse[]>('/api/staff', {
      method: 'GET',
    })
  },

  /**
   * Create a new ACTIVE CASHIER account in the authenticated OWNER's shop.
   */
  async create(data: CreateStaffRequest): Promise<StaffMemberResponse> {
    return apiRequest<StaffMemberResponse>('/api/staff', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  /**
   * Update a same-shop CASHIER's fullName and email.
   */
  async update(id: number, data: UpdateStaffRequest): Promise<StaffMemberResponse> {
    return apiRequest<StaffMemberResponse>(`/api/staff/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  /**
   * Activate or deactivate a same-shop CASHIER account.
   */
  async updateStatus(
    id: number,
    data: UpdateStaffStatusRequest
  ): Promise<StaffMemberResponse> {
    return apiRequest<StaffMemberResponse>(`/api/staff/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
  },

  /**
   * Reset a same-shop CASHIER's password and mark mustChangePassword=true.
   */
  async resetPassword(
    id: number,
    data: ResetStaffPasswordRequest
  ): Promise<ResetStaffPasswordResponse> {
    return apiRequest<ResetStaffPasswordResponse>(`/api/staff/${id}/password`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },
}






