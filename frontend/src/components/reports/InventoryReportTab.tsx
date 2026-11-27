import React, { useState } from 'react'
import {
  Boxes,
  Layers,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Coins,
  Info,
  Clock,
  ArrowRight,
} from 'lucide-react'
import type { InventoryReportResponse } from '../../api/types'
import { formatLKR } from '../pos/types'

interface InventoryReportTabProps {
  data: InventoryReportResponse | null
  isLoading: boolean
}

type SubSection = 'low_stock' | 'out_of_stock' | 'adjustments'

export const InventoryReportTab: React.FC<InventoryReportTabProps> = ({ data, isLoading }) => {
  const [subSection, setSubSection] = useState<SubSection>('low_stock')

  if (isLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div className="digexa-reports-kpis">
          {[1, 2, 3, 4, 5, 6].map((i) => (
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

  const totalProducts = data?.totalProducts ?? 0
  const totalUnits = data?.totalUnitsInStock ?? 0
  const inStock = data?.inStockProducts ?? 0
  const lowStock = data?.lowStockProducts ?? 0
  const outOfStock = data?.outOfStockProducts ?? 0
  const retailValuation = data?.retailValuation ?? 0
  const costValuationAvailable = data?.costValuationAvailable ?? false
  const costValuationNote =
    data?.costValuationNote ||
    'Product purchase cost is not tracked in the current catalog schema.'

  const lowStockItems = data?.lowStockItems || []
  const outOfStockItems = data?.outOfStockItems || []
  const adjustments = data?.recentAdjustments || []

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* 6 KPI Cards Grid */}
      <div className="digexa-reports-kpis">
        <div className="digexa-reports-kpi-card">
          <div className="digexa-reports-kpi-card__header">
            <span className="digexa-reports-kpi-card__title">Total Products</span>
            <div className="digexa-reports-kpi-card__icon digexa-reports-kpi-card__icon--emerald">
              <Boxes size={20} />
            </div>
          </div>
          <div className="digexa-reports-kpi-card__value">{totalProducts.toLocaleString()}</div>
          <span className="digexa-reports-kpi-card__subtitle">Active catalog listings</span>
        </div>

        <div className="digexa-reports-kpi-card">
          <div className="digexa-reports-kpi-card__header">
            <span className="digexa-reports-kpi-card__title">Stock Units</span>
            <div className="digexa-reports-kpi-card__icon digexa-reports-kpi-card__icon--blue">
              <Layers size={20} />
            </div>
          </div>
          <div className="digexa-reports-kpi-card__value">{totalUnits.toLocaleString()}</div>
          <span className="digexa-reports-kpi-card__subtitle">Total units across all shelves</span>
        </div>

        <div className="digexa-reports-kpi-card">
          <div className="digexa-reports-kpi-card__header">
            <span className="digexa-reports-kpi-card__title">In Stock</span>
            <div className="digexa-reports-kpi-card__icon digexa-reports-kpi-card__icon--emerald">
              <CheckCircle2 size={20} />
            </div>
          </div>
          <div className="digexa-reports-kpi-card__value" style={{ color: '#059669' }}>
            {inStock.toLocaleString()}
          </div>
          <span className="digexa-reports-kpi-card__subtitle">Healthy inventory level</span>
        </div>

        <div className="digexa-reports-kpi-card">
          <div className="digexa-reports-kpi-card__header">
            <span className="digexa-reports-kpi-card__title">Low Stock</span>
            <div className="digexa-reports-kpi-card__icon digexa-reports-kpi-card__icon--amber">
              <AlertTriangle size={20} />
            </div>
          </div>
          <div className="digexa-reports-kpi-card__value" style={{ color: '#d97706' }}>
            {lowStock.toLocaleString()}
          </div>
          <span className="digexa-reports-kpi-card__subtitle">At or below reorder threshold</span>
        </div>

        <div className="digexa-reports-kpi-card">
          <div className="digexa-reports-kpi-card__header">
            <span className="digexa-reports-kpi-card__title">Out of Stock</span>
            <div className="digexa-reports-kpi-card__icon digexa-reports-kpi-card__icon--rose">
              <XCircle size={20} />
            </div>
          </div>
          <div className="digexa-reports-kpi-card__value" style={{ color: '#e11d48' }}>
            {outOfStock.toLocaleString()}
          </div>
          <span className="digexa-reports-kpi-card__subtitle">0 quantity remaining</span>
        </div>

        <div className="digexa-reports-kpi-card">
          <div className="digexa-reports-kpi-card__header">
            <span className="digexa-reports-kpi-card__title">Retail Stock Valuation</span>
            <div className="digexa-reports-kpi-card__icon digexa-reports-kpi-card__icon--purple">
              <Coins size={20} />
            </div>
          </div>
          <div className="digexa-reports-kpi-card__value">{formatLKR(retailValuation)}</div>
          <span className="digexa-reports-kpi-card__subtitle">Gross selling value (Price × Stock)</span>
        </div>
      </div>

      {/* Valuation Policy Notice Banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.75rem',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '1rem 1.25rem',
          fontSize: '0.8125rem',
          color: '#475569',
          lineHeight: '1.45',
        }}
      >
        <Info size={18} color="#0284c7" style={{ flexShrink: 0, marginTop: '2px' }} />
        <div>
          <strong style={{ color: '#0f172a' }}>Valuation Policy Notice:</strong> Retail Stock
          Valuation is calculated by multiplying on-hand quantity by retail selling price. It
          represents potential gross sales value, <em>not</em> inventory acquisition cost or net
          profit.{' '}
          {!costValuationAvailable && (
            <span style={{ color: '#b45309', fontWeight: 600 }}>
              (Cost valuation unavailable: {costValuationNote})
            </span>
          )}
        </div>
      </div>

      {/* Subsections: Low Stock / Out of Stock / Recent Adjustments */}
      <div className="digexa-reports-card">
        <div className="digexa-reports-card__header">
          <div>
            <h3 className="digexa-reports-card__title">Inventory Health & Adjustments</h3>
            <p className="digexa-reports-card__desc">Review critical stock levels and stock movement</p>
          </div>
          <div className="digexa-reports-chart-metric-selector">
            <button
              type="button"
              className={`digexa-reports-chart-metric-btn ${
                subSection === 'low_stock' ? 'digexa-reports-chart-metric-btn--active' : ''
              }`}
              onClick={() => setSubSection('low_stock')}
            >
              Low Stock ({lowStockItems.length})
            </button>
            <button
              type="button"
              className={`digexa-reports-chart-metric-btn ${
                subSection === 'out_of_stock' ? 'digexa-reports-chart-metric-btn--active' : ''
              }`}
              onClick={() => setSubSection('out_of_stock')}
            >
              Out of Stock ({outOfStockItems.length})
            </button>
            <button
              type="button"
              className={`digexa-reports-chart-metric-btn ${
                subSection === 'adjustments' ? 'digexa-reports-chart-metric-btn--active' : ''
              }`}
              onClick={() => setSubSection('adjustments')}
            >
              Recent Adjustments ({adjustments.length})
            </button>
          </div>
        </div>

        {/* Low Stock Table */}
        {subSection === 'low_stock' && (
          <>
            {lowStockItems.length === 0 ? (
              <div
                style={{
                  height: '160px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#94a3b8',
                  fontSize: '0.875rem',
                }}
              >
                No low-stock items detected. All products have healthy inventory!
              </div>
            ) : (
              <div className="digexa-reports-table-container">
                <table className="digexa-reports-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th className="num-cell">Current Stock</th>
                      <th className="num-cell">Threshold</th>
                      <th className="num-cell">Selling Price</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lowStockItems.map((item) => (
                      <tr key={item.productId}>
                        <td>
                          <strong>{item.productName}</strong>
                        </td>
                        <td>{item.category || '—'}</td>
                        <td className="num-cell">
                          <strong style={{ color: '#d97706' }}>{item.stockQuantity}</strong>
                        </td>
                        <td className="num-cell">{item.lowStockThreshold}</td>
                        <td className="num-cell">{formatLKR(item.sellingPrice)}</td>
                        <td>
                          <span className="digexa-badge digexa-badge--low-stock">
                            <AlertTriangle size={12} /> Low Stock
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* Out of Stock Table */}
        {subSection === 'out_of_stock' && (
          <>
            {outOfStockItems.length === 0 ? (
              <div
                style={{
                  height: '160px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#94a3b8',
                  fontSize: '0.875rem',
                }}
              >
                Zero out-of-stock items. Fully stocked!
              </div>
            ) : (
              <div className="digexa-reports-table-container">
                <table className="digexa-reports-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th className="num-cell">Stock</th>
                      <th className="num-cell">Threshold</th>
                      <th className="num-cell">Selling Price</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {outOfStockItems.map((item) => (
                      <tr key={item.productId}>
                        <td>
                          <strong>{item.productName}</strong>
                        </td>
                        <td>{item.category || '—'}</td>
                        <td className="num-cell">
                          <strong style={{ color: '#e11d48' }}>0</strong>
                        </td>
                        <td className="num-cell">{item.lowStockThreshold}</td>
                        <td className="num-cell">{formatLKR(item.sellingPrice)}</td>
                        <td>
                          <span className="digexa-badge digexa-badge--out-of-stock">
                            <XCircle size={12} /> Out of Stock
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* Recent Adjustments Table */}
        {subSection === 'adjustments' && (
          <>
            {adjustments.length === 0 ? (
              <div
                style={{
                  height: '160px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#94a3b8',
                  fontSize: '0.875rem',
                }}
              >
                No manual stock adjustments on record.
              </div>
            ) : (
              <div className="digexa-reports-table-container">
                <table className="digexa-reports-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th className="num-cell">Adjustment</th>
                      <th className="num-cell">Stock Change</th>
                      <th>Reason</th>
                      <th>Adjusted By</th>
                      <th>Timestamp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adjustments.map((adj) => {
                      const isPositive = adj.adjustmentQuantity > 0
                      return (
                        <tr key={adj.id}>
                          <td>
                            <strong>{adj.productName}</strong>
                          </td>
                          <td className="num-cell">
                            <span
                              style={{
                                color: isPositive ? '#059669' : '#e11d48',
                                fontWeight: 700,
                              }}
                            >
                              {isPositive ? `+${adj.adjustmentQuantity}` : adj.adjustmentQuantity}
                            </span>
                          </td>
                          <td className="num-cell">
                            {adj.previousQuantity} <ArrowRight size={12} style={{ display: 'inline', verticalAlign: 'middle' }} />{' '}
                            <strong>{adj.newQuantity}</strong>
                          </td>
                          <td>
                            <span
                              style={{
                                background: '#f1f5f9',
                                color: '#334155',
                                padding: '0.2rem 0.5rem',
                                borderRadius: '6px',
                                fontSize: '0.75rem',
                                fontWeight: 600,
                              }}
                            >
                              {adj.reason}
                            </span>
                            {adj.note && (
                              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
                                {adj.note}
                              </div>
                            )}
                          </td>
                          <td>{adj.userFullName}</td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', color: '#64748b' }}>
                              <Clock size={12} />
                              <span>{adj.createdAt ? new Date(adj.createdAt).toLocaleString() : '—'}</span>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

