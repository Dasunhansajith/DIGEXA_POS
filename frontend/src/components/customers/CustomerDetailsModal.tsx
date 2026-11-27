import React, { useState, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import {
  ShoppingBag,
  TrendingUp,
  CreditCard,
  X,
  Edit2,
  Archive,
  Printer,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Clock,
} from 'lucide-react'
import type {
  CustomerResponse,
  CustomerStatsResponse,
  SaleResponse,
  PageResponse,
} from '../../api/types'
import { customerApi } from '../../api/client'
import { formatLKR } from '../pos/types'

interface CustomerDetailsModalProps {
  isOpen: boolean
  customer: CustomerResponse | null
  onEdit: (customer: CustomerResponse) => void
  onArchive: (customer: CustomerResponse) => void
  onPrintReceipt: (sale: SaleResponse) => void
  onClose: () => void
}

const formatDate = (isoString?: string | null): string => {
  if (!isoString) return '—'
  try {
    const d = new Date(isoString)
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return isoString
  }
}

export const CustomerDetailsModal: React.FC<CustomerDetailsModalProps> = ({
  isOpen,
  customer,
  onEdit,
  onArchive,
  onPrintReceipt,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'history'>('overview')
  const [stats, setStats] = useState<CustomerStatsResponse | null>(null)
  const [isStatsLoading, setIsStatsLoading] = useState(false)

  // Purchase History
  const [salesPage, setSalesPage] = useState<PageResponse<SaleResponse> | null>(null)
  const [isSalesLoading, setIsSalesLoading] = useState(false)
  const [historyPage, setHistoryPage] = useState(0)

  // Prevent background scrolling while modal is open
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = originalOverflow
      }
    }
  }, [isOpen])

  // Fetch stats and sales whenever customer changes or modal opens
  const fetchCustomerData = useCallback(async (customerId: number) => {
    setIsStatsLoading(true)
    setIsSalesLoading(true)
    try {
      const [statsData, salesData] = await Promise.all([
        customerApi.getStats(customerId),
        customerApi.getSales(customerId, 0, 10),
      ])
      setStats(statsData)
      setSalesPage(salesData)
      setHistoryPage(0)
    } catch (err) {
      console.error('Failed to load customer details:', err)
    } finally {
      setIsStatsLoading(false)
      setIsSalesLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isOpen && customer) {
      setActiveTab('overview')
      fetchCustomerData(customer.id)
    } else {
      setStats(null)
      setSalesPage(null)
    }
  }, [isOpen, customer, fetchCustomerData])

  // Pagination in purchase history
  const handlePageChange = async (newPage: number) => {
    if (!customer || isSalesLoading) return
    setIsSalesLoading(true)
    try {
      const data = await customerApi.getSales(customer.id, newPage, 10)
      setSalesPage(data)
      setHistoryPage(newPage)
    } catch (err) {
      console.error('Failed to load page:', err)
    } finally {
      setIsSalesLoading(false)
    }
  }

  // Handle ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !customer || typeof document === 'undefined') return null

  const sales = salesPage?.content || []
  const totalSalesCount = salesPage?.totalElements || 0
  const totalSalesPages = salesPage?.totalPages || 0

  const modalContent = (
    <div
      className="digexa-modal-backdrop pos-modal-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="digexa-modal customer-details-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-details-modal-title"
      >
        {/* Header */}
        <div className="digexa-modal__header" style={{ paddingBottom: '0.75rem' }}>
          <div className="pos-modal__header-content">
            <div className="customer-avatar" style={{ width: 44, height: 44, fontSize: '1rem' }}>
              {customer.name
                .split(/\s+/)
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <h3 id="customer-details-modal-title" className="digexa-modal__title" style={{ fontSize: '1.25rem' }}>
                  {customer.name}
                </h3>
                <span className="customer-receipt-badge">#C{customer.id}</span>
              </div>
              <p className="digexa-modal__subtitle">
                Customer since {formatDate(customer.createdAt)}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              type="button"
              className="customer-action-btn customer-action-btn--edit"
              onClick={() => {
                onClose()
                onEdit(customer)
              }}
              title="Edit customer details"
            >
              <Edit2 size={13} />
              <span>Edit</span>
            </button>

            <button
              type="button"
              className="customer-action-btn customer-action-btn--archive"
              onClick={() => {
                onClose()
                onArchive(customer)
              }}
              title="Archive customer"
            >
              <Archive size={13} />
              <span>Archive</span>
            </button>

            <button
              type="button"
              className="digexa-modal__close-btn"
              onClick={onClose}
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Tab Selection */}
        <div style={{ padding: '0 1.5rem' }}>
          <div className="customer-details-tabs">
            <button
              type="button"
              className={`customer-details-tab ${activeTab === 'overview' ? 'customer-details-tab--active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              Overview & Analytics
            </button>
            <button
              type="button"
              className={`customer-details-tab ${activeTab === 'history' ? 'customer-details-tab--active' : ''}`}
              onClick={() => setActiveTab('history')}
            >
              Purchase History ({totalSalesCount})
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div style={{ padding: '1rem 1.5rem', overflowY: 'auto', flex: 1 }}>
          {activeTab === 'overview' ? (
            <>
              {/* Statistics Grid */}
              <div className="customer-stats-grid">
                {/* Total Orders */}
                <div className="customer-stat-card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="customer-stat-label">Total Orders</span>
                    <ShoppingBag size={16} style={{ color: '#10b981' }} />
                  </div>
                  <span className="customer-stat-value">
                    {isStatsLoading ? '—' : stats?.totalOrders || 0}
                  </span>
                </div>

                {/* Total Spent */}
                <div className="customer-stat-card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="customer-stat-label">Total Spent</span>
                    <TrendingUp size={16} style={{ color: '#059669' }} />
                  </div>
                  <span className="customer-stat-value customer-stat-value--emerald">
                    {isStatsLoading ? '—' : formatLKR(stats?.totalSpent || 0)}
                  </span>
                </div>

                {/* Average Order Value */}
                <div className="customer-stat-card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="customer-stat-label">Average Order</span>
                    <CreditCard size={16} style={{ color: '#0284c7' }} />
                  </div>
                  <span className="customer-stat-value">
                    {isStatsLoading ? '—' : formatLKR(stats?.averageOrderValue || 0)}
                  </span>
                </div>

                {/* Last Purchase Date */}
                <div className="customer-stat-card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="customer-stat-label">Last Purchase</span>
                    <Clock size={16} style={{ color: '#8b5cf6' }} />
                  </div>
                  <span className="customer-stat-value" style={{ fontSize: '0.9375rem', fontWeight: 600 }}>
                    {isStatsLoading ? '—' : formatDate(stats?.lastPurchaseDate)}
                  </span>
                </div>
              </div>

              {/* Profile Details Card */}
              <div
                style={{
                  backgroundColor: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                }}
              >
                <h4 style={{ margin: 0, fontSize: '0.875rem', fontWeight: 700, color: '#0f172a' }}>
                  Contact Information
                </h4>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block' }}>Phone</span>
                    <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#1e293b' }}>
                      {customer.phone || 'Not provided'}
                    </span>
                  </div>

                  <div>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block' }}>Email</span>
                    <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#1e293b' }}>
                      {customer.email || 'Not provided'}
                    </span>
                  </div>

                  <div style={{ gridColumn: '1 / -1' }}>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block' }}>Billing Address</span>
                    <span style={{ fontSize: '0.875rem', fontWeight: 500, color: '#334155' }}>
                      {customer.address || 'No address on file'}
                    </span>
                  </div>

                  {customer.notes && (
                    <div style={{ gridColumn: '1 / -1' }}>
                      <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block' }}>Customer Notes</span>
                      <p
                        style={{
                          margin: '0.25rem 0 0',
                          fontSize: '0.8125rem',
                          color: '#475569',
                          backgroundColor: '#f8fafc',
                          padding: '0.75rem',
                          borderRadius: '8px',
                          border: '1px solid #f1f5f9',
                          lineHeight: 1.5,
                        }}
                      >
                        {customer.notes}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            /* Purchase History Tab */
            <div>
              {isSalesLoading ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                  <Loader2 size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem', color: '#10b981' }} />
                  <span>Loading purchase history...</span>
                </div>
              ) : sales.length === 0 ? (
                <div className="customers-empty-state" style={{ padding: '3rem 1rem' }}>
                  <ShoppingBag size={32} style={{ color: '#cbd5e1', marginBottom: '0.75rem' }} />
                  <h4 style={{ margin: '0 0 0.25rem', fontSize: '1rem', color: '#0f172a' }}>
                    No Purchases Recorded
                  </h4>
                  <p style={{ margin: 0, fontSize: '0.8125rem', color: '#64748b' }}>
                    This customer has not completed any sales yet. Select them at checkout to link transactions.
                  </p>
                </div>
              ) : (
                <>
                  <table className="customer-history-table">
                    <thead>
                      <tr>
                        <th>Receipt #</th>
                        <th>Date & Time</th>
                        <th>Payment</th>
                        <th>Total (LKR)</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sales.map((sale) => (
                        <tr key={sale.id}>
                          <td>
                            <span className="customer-receipt-badge">{sale.receiptNumber}</span>
                          </td>
                          <td>{formatDate(sale.createdAt)}</td>
                          <td>
                            <span style={{ fontWeight: 600, color: '#334155' }}>
                              {sale.paymentMethod}
                            </span>
                          </td>
                          <td style={{ fontWeight: 700, color: '#059669' }}>
                            {formatLKR(sale.totalAmount)}
                          </td>
                          <td>
                            <span
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                color: '#047857',
                                backgroundColor: '#d1fae5',
                                padding: '0.2rem 0.5rem',
                                borderRadius: '9999px',
                              }}
                            >
                              {sale.status}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="customer-action-btn customer-action-btn--details"
                              onClick={() => onPrintReceipt(sale)}
                              title="View & Print Receipt"
                            >
                              <Printer size={13} />
                              <span>Receipt</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* History Pagination */}
                  {totalSalesPages > 1 && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: '1rem',
                        paddingTop: '0.75rem',
                        borderTop: '1px solid #e2e8f0',
                      }}
                    >
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        Page {historyPage + 1} of {totalSalesPages}
                      </span>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          type="button"
                          className="customers-page-btn"
                          disabled={historyPage <= 0}
                          onClick={() => handlePageChange(historyPage - 1)}
                        >
                          <ChevronLeft size={14} />
                        </button>
                        <button
                          type="button"
                          className="customers-page-btn"
                          disabled={historyPage >= totalSalesPages - 1}
                          onClick={() => handlePageChange(historyPage + 1)}
                        >
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="digexa-modal__footer pos-modal__footer" style={{ borderTop: '1px solid #e2e8f0' }}>
          <button
            type="button"
            className="digexa-btn digexa-btn--secondary digexa-btn--sm"
            onClick={onClose}
          >
            Close Profile
          </button>
        </div>
      </div>
    </div>
  )

  return createPortal(modalContent, document.body)
}
