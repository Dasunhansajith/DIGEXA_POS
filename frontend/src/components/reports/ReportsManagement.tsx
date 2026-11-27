import React, { useState, useEffect, useCallback } from 'react'
import {
  BarChart3,
  TrendingUp,
  Package,
  Boxes,
  LineChart,
  RefreshCw,
  Download,
  Calendar,
  Lock,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react'
import type {
  AuthUser,
  ReportPeriod,
  SalesReportResponse,
  ProductReportResponse,
  InventoryReportResponse,
  ProfitReportResponse,
} from '../../api/types'
import { reportsApi, ApiError } from '../../api/client'
import { SalesReportTab } from './SalesReportTab'
import { ProductPerformanceTab } from './ProductPerformanceTab'
import { InventoryReportTab } from './InventoryReportTab'
import { ProfitReportTab } from './ProfitReportTab'
import { ExportReportModal } from './ExportReportModal'
import '../../styles/reports.css'

interface ReportsManagementProps {
  user: AuthUser | null
  onSignOut?: () => void
}

export type ReportTabKey = 'sales' | 'products' | 'inventory' | 'profit'

/**
 * Helper to calculate YYYY-MM-DD in Asia/Colombo timezone.
 */
const getShopDateString = (daysAgo = 0): string => {
  const now = new Date()
  const colombo = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Colombo' }))
  colombo.setDate(colombo.getDate() - daysAgo)
  const yyyy = colombo.getFullYear()
  const mm = String(colombo.getMonth() + 1).padStart(2, '0')
  const dd = String(colombo.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

const PERIOD_OPTIONS: Array<{ key: ReportPeriod; label: string }> = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'last7days', label: 'Last 7 Days' },
  { key: 'last30days', label: 'Last 30 Days' },
  { key: 'this_month', label: 'This Month' },
  { key: 'custom', label: 'Custom Range' },
]

export const ReportsManagement: React.FC<ReportsManagementProps> = ({ user }) => {
  const isOwner = user?.role?.toUpperCase() === 'OWNER'

  // Tab State: If CASHIER, default to 'products' instead of 'sales'
  const [activeTab, setActiveTab] = useState<ReportTabKey>(() => (isOwner ? 'sales' : 'products'))

  // Date Filters State
  const [period, setPeriod] = useState<ReportPeriod>('today')
  const [customStart, setCustomStart] = useState<string>(() => getShopDateString(0))
  const [customEnd, setCustomEnd] = useState<string>(() => getShopDateString(0))

  // Product Tab Table States
  const [productPage, setProductPage] = useState<number>(0)
  const [productSortBy, setProductSortBy] = useState<'revenue' | 'unitsSold' | 'name'>('revenue')
  const [productSortDir, setProductSortDir] = useState<'asc' | 'desc'>('desc')

  // Data States
  const [salesData, setSalesData] = useState<SalesReportResponse | null>(null)
  const [productData, setProductData] = useState<ProductReportResponse | null>(null)
  const [inventoryData, setInventoryData] = useState<InventoryReportResponse | null>(null)
  const [profitData, setProfitData] = useState<ProfitReportResponse | null>(null)

  // Loading and Error States
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Export Modal State
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false)

  // Guard against non-owners accessing sales/profit tab directly
  useEffect(() => {
    if (!isOwner && (activeTab === 'sales' || activeTab === 'profit')) {
      setActiveTab('products')
    }
  }, [isOwner, activeTab])

  // Fetch Report Data based on active tab and filters
  const fetchActiveReport = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) {
        setIsRefreshing(true)
      } else {
        setIsLoading(true)
      }
      setErrorMessage(null)

      try {
        const filterParams = {
          period,
          startDate: period === 'custom' ? customStart : undefined,
          endDate: period === 'custom' ? customEnd : undefined,
        }

        if (activeTab === 'sales') {
          if (!isOwner) {
            setErrorMessage('Access denied: Financial sales reports require OWNER role.')
            return
          }
          const data = await reportsApi.getSalesReport(filterParams)
          setSalesData(data)
        } else if (activeTab === 'products') {
          const data = await reportsApi.getProductReport({
            ...filterParams,
            page: productPage,
            size: 20,
            sortBy: productSortBy,
            sortDir: productSortDir,
          })
          setProductData(data)
        } else if (activeTab === 'inventory') {
          const data = await reportsApi.getInventoryReport()
          setInventoryData(data)
        } else if (activeTab === 'profit') {
          if (!isOwner) {
            setErrorMessage('Access denied: Profit reports require OWNER role.')
            return
          }
          const data = await reportsApi.getProfitReport(filterParams)
          setProfitData(data)
        }
      } catch (err: unknown) {
        let msg = 'Failed to load report data from server'
        if (err instanceof ApiError) {
          if (err.status === 403) {
            msg = 'Permission denied: This report requires OWNER role.'
          } else {
            msg = err.message
          }
        } else if (err instanceof Error) {
          msg = err.message
        }
        setErrorMessage(msg)
      } finally {
        setIsLoading(false)
        setIsRefreshing(false)
      }
    },
    [activeTab, period, customStart, customEnd, productPage, productSortBy, productSortDir, isOwner]
  )

  useEffect(() => {
    fetchActiveReport(false)
  }, [fetchActiveReport])

  // Handle Tab Switch
  const handleTabChange = (tab: ReportTabKey) => {
    if (!isOwner && (tab === 'sales' || tab === 'profit')) {
      return
    }
    setActiveTab(tab)
  }

  // Handle Sort Change in Product Tab
  const handleProductSort = (newSortBy: 'revenue' | 'unitsSold' | 'name') => {
    if (productSortBy === newSortBy) {
      setProductSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setProductSortBy(newSortBy)
      setProductSortDir('desc')
    }
    setProductPage(0)
  }

  return (
    <div className="digexa-reports-page">
      {/* 1. Header */}
      <header className="digexa-reports-header">
        <div className="digexa-reports-header__left">
          <div className="digexa-reports-header__pill">
            <BarChart3 size={14} />
            <span>Executive Business Intelligence</span>
          </div>
          <h1 className="digexa-reports-header__title">Reports & Insights</h1>
          <p className="digexa-reports-header__subtitle">
            Analyze your shop's sales, products, inventory, and business performance.
          </p>
        </div>

        <div className="digexa-reports-header__actions">
          <button
            type="button"
            className="digexa-reports-btn digexa-reports-btn--secondary"
            onClick={() => fetchActiveReport(true)}
            disabled={isLoading || isRefreshing}
            title="Refresh current report"
          >
            <RefreshCw size={16} className={isRefreshing ? 'digexa-spin' : ''} />
            <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            className="digexa-reports-btn digexa-reports-btn--primary"
            onClick={() => setIsExportModalOpen(true)}
            title="Export CSV data"
          >
            <Download size={16} />
            <span>Export CSV</span>
          </button>
        </div>
      </header>

      {/* 2. Navigation Tabs */}
      <nav className="digexa-reports-tabs" aria-label="Report Views">
        {/* Sales Report Tab */}
        <button
          type="button"
          className={`digexa-reports-tab-btn ${
            activeTab === 'sales' ? 'digexa-reports-tab-btn--active' : ''
          } ${!isOwner ? 'digexa-reports-tab-btn--disabled' : ''}`}
          onClick={() => handleTabChange('sales')}
          disabled={!isOwner}
          title={!isOwner ? 'Sales Report requires OWNER role' : 'Sales Report'}
        >
          <TrendingUp size={16} />
          <span>Sales Report</span>
          {!isOwner && (
            <span className="digexa-reports-tab-tag digexa-reports-tab-tag--owner">
              <Lock size={10} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '2px' }} />
              Owner
            </span>
          )}
        </button>

        {/* Product Performance Tab */}
        <button
          type="button"
          className={`digexa-reports-tab-btn ${
            activeTab === 'products' ? 'digexa-reports-tab-btn--active' : ''
          }`}
          onClick={() => handleTabChange('products')}
        >
          <Package size={16} />
          <span>Product Performance</span>
        </button>

        {/* Inventory Report Tab */}
        <button
          type="button"
          className={`digexa-reports-tab-btn ${
            activeTab === 'inventory' ? 'digexa-reports-tab-btn--active' : ''
          }`}
          onClick={() => handleTabChange('inventory')}
        >
          <Boxes size={16} />
          <span>Inventory Report</span>
        </button>

        {/* Profit Report Tab */}
        <button
          type="button"
          className={`digexa-reports-tab-btn ${
            activeTab === 'profit' ? 'digexa-reports-tab-btn--active' : ''
          } ${!isOwner ? 'digexa-reports-tab-btn--disabled' : ''}`}
          onClick={() => handleTabChange('profit')}
          disabled={!isOwner}
          title={!isOwner ? 'Profit Report requires OWNER role' : 'Profit Report'}
        >
          <LineChart size={16} />
          <span>Profit Report</span>
          {isOwner ? (
            <span className="digexa-reports-tab-tag digexa-reports-tab-tag--info">Info</span>
          ) : (
            <span className="digexa-reports-tab-tag digexa-reports-tab-tag--owner">
              <Lock size={10} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '2px' }} />
              Owner
            </span>
          )}
        </button>
      </nav>

      {/* 3. Date Filters Bar (Shown for Sales, Products, and Profit tabs) */}
      {activeTab !== 'inventory' && (
        <div className="digexa-reports-filters">
          <div className="digexa-reports-filters__left">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#64748b', fontSize: '0.8125rem', fontWeight: 600 }}>
              <Calendar size={16} />
              <span>Timeline:</span>
            </div>

            <div className="digexa-reports-filters__pills">
              {PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className={`digexa-reports-pill-btn ${
                    period === opt.key ? 'digexa-reports-pill-btn--active' : ''
                  }`}
                  onClick={() => {
                    setPeriod(opt.key)
                    setProductPage(0)
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Date Range Inputs */}
          {period === 'custom' && (
            <div className="digexa-reports-custom-range">
              <input
                type="date"
                value={customStart}
                onChange={(e) => {
                  setCustomStart(e.target.value)
                  setProductPage(0)
                }}
              />
              <span style={{ color: '#94a3b8', fontSize: '0.8125rem' }}>to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => {
                  setCustomEnd(e.target.value)
                  setProductPage(0)
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* 4. Error Display with Retry */}
      {errorMessage && (
        <div className="digexa-reports-error-state">
          <AlertTriangle size={36} className="digexa-reports-error-icon" />
          <h3 className="digexa-reports-error-title">Unable to Load Report Data</h3>
          <p className="digexa-reports-error-desc">{errorMessage}</p>
          <button
            type="button"
            className="digexa-reports-btn digexa-reports-btn--primary"
            style={{ marginTop: '0.5rem' }}
            onClick={() => fetchActiveReport(false)}
          >
            <RotateCcw size={16} />
            <span>Try Again</span>
          </button>
        </div>
      )}

      {/* 5. Active Tab Content */}
      {!errorMessage && (
        <>
          {activeTab === 'sales' && (
            <SalesReportTab data={salesData} isLoading={isLoading} />
          )}

          {activeTab === 'products' && (
            <ProductPerformanceTab
              data={productData}
              isLoading={isLoading}
              sortBy={productSortBy}
              sortDir={productSortDir}
              onSortChange={handleProductSort}
              currentPage={productPage}
              onPageChange={(page) => setProductPage(page)}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryReportTab data={inventoryData} isLoading={isLoading} />
          )}

          {activeTab === 'profit' && (
            <ProfitReportTab data={profitData} isLoading={isLoading} />
          )}
        </>
      )}

      {/* 6. CSV Export Modal */}
      <ExportReportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        isOwner={isOwner}
        selectedPeriod={period}
        customStartDate={customStart}
        customEndDate={customEnd}
      />
    </div>
  )
}

