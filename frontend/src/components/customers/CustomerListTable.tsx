import React from 'react'
import {
  Phone,
  Mail,
  MapPin,
  Calendar,
  Eye,
  Edit2,
  Archive,
  ChevronLeft,
  ChevronRight,
  UserX,
} from 'lucide-react'
import type { CustomerResponse, PageResponse } from '../../api/types'

interface CustomerListTableProps {
  customersPage: PageResponse<CustomerResponse> | null
  isLoading: boolean
  currentPage: number
  pageSize: number
  onPageChange: (newPage: number) => void
  onPageSizeChange: (newSize: number) => void
  onViewDetails: (customer: CustomerResponse) => void
  onEdit: (customer: CustomerResponse) => void
  onArchive: (customer: CustomerResponse) => void
  onAddNew: () => void
}

/**
 * Format ISO datetime to localized readable string.
 */
const formatDate = (isoString?: string): string => {
  if (!isoString) return '—'
  try {
    const d = new Date(isoString)
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return isoString
  }
}

/**
 * Generate 2-letter uppercase initials from full name.
 */
const getInitials = (name: string): string => {
  if (!name) return 'CU'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export const CustomerListTable: React.FC<CustomerListTableProps> = ({
  customersPage,
  isLoading,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onViewDetails,
  onEdit,
  onArchive,
  onAddNew,
}) => {
  const customers = customersPage?.content || []
  const totalElements = customersPage?.totalElements || 0
  const totalPages = customersPage?.totalPages || 0

  return (
    <div className="customers-table-container">
      <div className="customers-table-wrapper">
        <table className="customers-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Phone</th>
              <th>Email</th>
              <th>Address</th>
              <th>Joined Date</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              // Shimmer Loading Skeleton (5 rows)
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={`shimmer-${idx}`}>
                  <td>
                    <div className="customer-cell-profile">
                      <div className="customer-shimmer" style={{ width: 36, height: 36, borderRadius: 10 }} />
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                        <div className="customer-shimmer" style={{ width: '120px' }} />
                        <div className="customer-shimmer" style={{ width: '60px', height: 12 }} />
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="customer-shimmer" style={{ width: '100px' }} />
                  </td>
                  <td>
                    <div className="customer-shimmer" style={{ width: '130px' }} />
                  </td>
                  <td>
                    <div className="customer-shimmer" style={{ width: '140px' }} />
                  </td>
                  <td>
                    <div className="customer-shimmer" style={{ width: '90px' }} />
                  </td>
                  <td>
                    <div className="customer-shimmer" style={{ width: '120px', marginLeft: 'auto' }} />
                  </td>
                </tr>
              ))
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <div className="customers-empty-state">
                    <div className="customers-empty-icon">
                      <UserX size={28} />
                    </div>
                    <h4 className="customers-empty-title">No Customers Found</h4>
                    <p className="customers-empty-subtitle">
                      There are no active customers matching your criteria. Add new customers to track purchases and build loyalty.
                    </p>
                    <button
                      type="button"
                      className="digexa-btn-add-customer"
                      onClick={onAddNew}
                    >
                      + Add First Customer
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              customers.map((cust) => (
                <tr key={cust.id}>
                  {/* Name & Avatar */}
                  <td>
                    <div className="customer-cell-profile">
                      <div className="customer-avatar" title={cust.name}>
                        {getInitials(cust.name)}
                      </div>
                      <div className="customer-name-group">
                        <span className="customer-name-text">{cust.name}</span>
                        <span className="customer-id-text">ID: #C{cust.id}</span>
                      </div>
                    </div>
                  </td>

                  {/* Phone */}
                  <td>
                    {cust.phone ? (
                      <span className="customer-phone-badge">
                        <Phone size={13} style={{ color: '#10b981' }} />
                        {cust.phone}
                      </span>
                    ) : (
                      <span style={{ color: '#cbd5e1' }}>—</span>
                    )}
                  </td>

                  {/* Email */}
                  <td>
                    {cust.email ? (
                      <span className="customer-email-badge">
                        <Mail size={13} />
                        {cust.email}
                      </span>
                    ) : (
                      <span style={{ color: '#cbd5e1' }}>—</span>
                    )}
                  </td>

                  {/* Address */}
                  <td>
                    {cust.address ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          maxWidth: '200px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          color: '#475569',
                          fontSize: '0.8125rem',
                        }}
                        title={cust.address}
                      >
                        <MapPin size={13} style={{ flexShrink: 0, color: '#94a3b8' }} />
                        {cust.address}
                      </span>
                    ) : (
                      <span style={{ color: '#cbd5e1' }}>—</span>
                    )}
                  </td>

                  {/* Created Date */}
                  <td>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#64748b', fontSize: '0.8125rem' }}>
                      <Calendar size={13} />
                      {formatDate(cust.createdAt)}
                    </span>
                  </td>

                  {/* Action Buttons */}
                  <td style={{ textAlign: 'right' }}>
                    <div className="customer-row-actions" style={{ justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="customer-action-btn customer-action-btn--details"
                        onClick={() => onViewDetails(cust)}
                        title="View profile and purchase history"
                      >
                        <Eye size={13} />
                        <span>Details</span>
                      </button>

                      <button
                        type="button"
                        className="customer-action-btn customer-action-btn--edit"
                        onClick={() => onEdit(cust)}
                        title="Edit customer details"
                      >
                        <Edit2 size={13} />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        className="customer-action-btn customer-action-btn--archive"
                        onClick={() => onArchive(cust)}
                        title="Archive customer (preserves historical sales)"
                      >
                        <Archive size={13} />
                        <span>Archive</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {!isLoading && totalElements > 0 && (
        <div className="customers-pagination-bar">
          <div className="customers-pagination-info">
            Showing <strong style={{ color: '#0f172a' }}>{currentPage * pageSize + 1}</strong> to{' '}
            <strong style={{ color: '#0f172a' }}>
              {Math.min((currentPage + 1) * pageSize, totalElements)}
            </strong>{' '}
            of <strong style={{ color: '#0f172a' }}>{totalElements}</strong> customers
          </div>

          <div className="customers-pagination-controls">
            <label htmlFor="customer-page-size" style={{ fontSize: '0.75rem', color: '#64748b' }}>
              Rows per page:
            </label>
            <select
              id="customer-page-size"
              className="customers-page-size-select"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>

            <span style={{ fontSize: '0.8125rem', color: '#64748b', margin: '0 0.5rem' }}>
              Page <strong>{currentPage + 1}</strong> of <strong>{totalPages || 1}</strong>
            </span>

            <button
              type="button"
              className="customers-page-btn"
              disabled={currentPage <= 0}
              onClick={() => onPageChange(currentPage - 1)}
              title="Previous Page"
              aria-label="Previous Page"
            >
              <ChevronLeft size={16} />
            </button>

            <button
              type="button"
              className="customers-page-btn"
              disabled={currentPage >= totalPages - 1}
              onClick={() => onPageChange(currentPage + 1)}
              title="Next Page"
              aria-label="Next Page"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
