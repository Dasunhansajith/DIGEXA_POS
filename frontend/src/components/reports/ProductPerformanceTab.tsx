import React from 'react'
import {
  Package,
  Layers,
  TrendingUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
} from 'lucide-react'
import type { ProductReportResponse } from '../../api/types'
import { formatLKR } from '../pos/types'

interface ProductPerformanceTabProps {
  data: ProductReportResponse | null
  isLoading: boolean
  sortBy: 'revenue' | 'unitsSold' | 'name'
  sortDir: 'asc' | 'desc'
  onSortChange: (sortBy: 'revenue' | 'unitsSold' | 'name') => void
  currentPage: number
  onPageChange: (newPage: number) => void
}

export const ProductPerformanceTab: React.FC<ProductPerformanceTabProps> = ({
  data,
  isLoading,
  sortBy,
  sortDir,
  onSortChange,
  currentPage,
  onPageChange,
}) => {
  if (isLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div className="digexa-reports-kpis">
          {[1, 2, 3].map((i) => (
            <div key={i} className="digexa-reports-kpi-card">
              <div className="digexa-reports-skeleton" style={{ height: '18px', width: '40%' }} />
              <div className="digexa-reports-skeleton" style={{ height: '36px', width: '60%' }} />
            </div>
          ))}
        </div>
        <div className="digexa-reports-card">
          <div className="digexa-reports-skeleton" style={{ height: '240px', width: '100%' }} />
        </div>
      </div>
    )
  }

  const productsSold = data?.totalProductsSold ?? 0
  const unitsSold = data?.totalUnitsSold ?? 0
  const totalRev = data?.totalProductRevenue ?? 0
  const pageResult = data?.products
  const productList = pageResult?.content || []
  const categoryList = data?.categoryPerformance || []

  const totalPages = pageResult?.totalPages || 0
  const totalElements = pageResult?.totalElements || 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* KPI Cards */}
      <div className="digexa-reports-kpis">
        <div className="digexa-reports-kpi-card">
          <div className="digexa-reports-kpi-card__header">
            <span className="digexa-reports-kpi-card__title">Products Sold</span>
            <div className="digexa-reports-kpi-card__icon digexa-reports-kpi-card__icon--emerald">
              <Package size={20} />
            </div>
          </div>
          <div className="digexa-reports-kpi-card__value">{productsSold.toLocaleString()}</div>
          <span className="digexa-reports-kpi-card__subtitle">Unique catalog items purchased</span>
        </div>

        <div className="digexa-reports-kpi-card">
          <div className="digexa-reports-kpi-card__header">
            <span className="digexa-reports-kpi-card__title">Total Units Sold</span>
            <div className="digexa-reports-kpi-card__icon digexa-reports-kpi-card__icon--blue">
              <Layers size={20} />
            </div>
          </div>
          <div className="digexa-reports-kpi-card__value">{unitsSold.toLocaleString()}</div>
          <span className="digexa-reports-kpi-card__subtitle">Individual quantity units moved</span>
        </div>

        <div className="digexa-reports-kpi-card">
          <div className="digexa-reports-kpi-card__header">
            <span className="digexa-reports-kpi-card__title">Total Product Revenue</span>
            <div className="digexa-reports-kpi-card__icon digexa-reports-kpi-card__icon--purple">
              <TrendingUp size={20} />
            </div>
          </div>
          <div className="digexa-reports-kpi-card__value">{formatLKR(totalRev)}</div>
          <span className="digexa-reports-kpi-card__subtitle">Aggregated item sales volume</span>
        </div>
      </div>

      {/* Category Performance Breakdown */}
      {categoryList.length > 0 && (
        <div className="digexa-reports-card">
          <div className="digexa-reports-card__header">
            <div>
              <h3 className="digexa-reports-card__title">Category Performance</h3>
              <p className="digexa-reports-card__desc">Revenue contribution across item departments</p>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '1rem',
            }}
          >
            {categoryList.map((cat, idx) => (
              <div key={idx} className="digexa-reports-breakdown-item">
                <div className="digexa-reports-breakdown-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <FolderOpen size={16} color="#059669" />
                    <span className="digexa-reports-breakdown-name">{cat.category}</span>
                  </div>
                  <span className="digexa-reports-breakdown-rev">{formatLKR(cat.revenue)}</span>
                </div>
                <div className="digexa-reports-breakdown-bar-bg">
                  <div
                    className="digexa-reports-breakdown-bar-fill"
                    style={{ width: `${Math.min(Math.max(cat.percentage, 0), 100)}%` }}
                  />
                </div>
                <div className="digexa-reports-breakdown-meta">
                  <span>{cat.unitsSold.toLocaleString()} units</span>
                  <strong>{cat.percentage}% revenue</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Product Ranking Table */}
      <div className="digexa-reports-card">
        <div className="digexa-reports-card__header">
          <div>
            <h3 className="digexa-reports-card__title">Best-Selling Products & Ranking</h3>
            <p className="digexa-reports-card__desc">
              Detailed breakdown of items sold in this reporting window
            </p>
          </div>
        </div>

        {productList.length === 0 ? (
          <div
            style={{
              height: '180px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8',
              fontSize: '0.875rem',
            }}
          >
            No product sales recorded in this date range.
          </div>
        ) : (
          <>
            <div className="digexa-reports-table-container">
              <table className="digexa-reports-table">
                <thead>
                  <tr>
                    <th
                      className="sortable"
                      onClick={() => onSortChange('name')}
                      title="Sort by Product Name"
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <span>Product</span>
                        <ArrowUpDown size={13} />
                        {sortBy === 'name' && (
                          <span style={{ color: '#10b981' }}>{sortDir === 'asc' ? '↑' : '↓'}</span>
                        )}
                      </div>
                    </th>
                    <th>Category</th>
                    <th
                      className="sortable num-cell"
                      onClick={() => onSortChange('unitsSold')}
                      title="Sort by Units Sold"
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          gap: '0.35rem',
                        }}
                      >
                        <span>Units Sold</span>
                        <ArrowUpDown size={13} />
                        {sortBy === 'unitsSold' && (
                          <span style={{ color: '#10b981' }}>{sortDir === 'asc' ? '↑' : '↓'}</span>
                        )}
                      </div>
                    </th>
                    <th
                      className="sortable num-cell"
                      onClick={() => onSortChange('revenue')}
                      title="Sort by Total Revenue"
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          gap: '0.35rem',
                        }}
                      >
                        <span>Total Revenue</span>
                        <ArrowUpDown size={13} />
                        {sortBy === 'revenue' && (
                          <span style={{ color: '#10b981' }}>{sortDir === 'asc' ? '↑' : '↓'}</span>
                        )}
                      </div>
                    </th>
                    <th className="num-cell">Avg Selling Price</th>
                    <th className="num-cell">Current Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {productList.map((prod, idx) => (
                    <tr key={prod.productId ?? idx}>
                      <td>
                        <strong>{prod.productName}</strong>
                      </td>
                      <td>
                        <span
                          style={{
                            background: '#f1f5f9',
                            color: '#475569',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '6px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                          }}
                        >
                          {prod.category || 'Uncategorized'}
                        </span>
                      </td>
                      <td className="num-cell">
                        <strong>{prod.unitsSold.toLocaleString()}</strong>
                      </td>
                      <td className="num-cell" style={{ color: '#059669', fontWeight: 700 }}>
                        {formatLKR(prod.revenue)}
                      </td>
                      <td className="num-cell">{formatLKR(prod.averagePrice)}</td>
                      <td className="num-cell">
                        {prod.currentStock !== null ? (
                          <span
                            style={{
                              color: prod.currentStock <= 5 ? '#d97706' : '#1e293b',
                              fontWeight: 600,
                            }}
                          >
                            {prod.currentStock}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="digexa-reports-pagination">
                <span className="digexa-reports-pagination__info">
                  Showing Page <strong>{currentPage + 1}</strong> of <strong>{totalPages}</strong>{' '}
                  ({totalElements} total products sold)
                </span>
                <div className="digexa-reports-pagination__controls">
                  <button
                    type="button"
                    className="digexa-reports-page-btn"
                    disabled={currentPage === 0}
                    onClick={() => onPageChange(currentPage - 1)}
                  >
                    <ChevronLeft size={16} />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    className="digexa-reports-page-btn"
                    disabled={currentPage >= totalPages - 1}
                    onClick={() => onPageChange(currentPage + 1)}
                  >
                    <span>Next</span>
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

