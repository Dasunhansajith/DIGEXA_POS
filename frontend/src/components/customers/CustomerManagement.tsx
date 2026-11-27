import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  Users,
  UserPlus,
  RefreshCw,
  Search,
  X,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react'
import type { CustomerResponse, PageResponse, SaleResponse } from '../../api/types'
import { customerApi, ApiError } from '../../api/client'
import { CustomerListTable } from './CustomerListTable'
import { CustomerFormModal } from './CustomerFormModal'
import { CustomerDetailsModal } from './CustomerDetailsModal'
import { ArchiveCustomerModal } from './ArchiveCustomerModal'
import { ReceiptModal } from '../pos/ReceiptModal'
import { ToastContainer, type ToastMessage } from '../common/Toast'
import '../../styles/customers.css'

interface CustomerManagementProps {
  onSignOut?: () => void
}

export const CustomerManagement: React.FC<CustomerManagementProps> = ({ onSignOut }) => {
  // State
  const [customersPage, setCustomersPage] = useState<PageResponse<CustomerResponse> | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [pageError, setPageError] = useState<string | null>(null)

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [sortKey, setSortKey] = useState<'createdAt:desc' | 'createdAt:asc' | 'name:asc' | 'name:desc'>('createdAt:desc')

  // Modals
  const [isFormModalOpen, setIsFormModalOpen] = useState(false)
  const [customerToEdit, setCustomerToEdit] = useState<CustomerResponse | null>(null)
  const [selectedCustomerForDetails, setSelectedCustomerForDetails] = useState<CustomerResponse | null>(null)
  const [customerToArchive, setCustomerToArchive] = useState<CustomerResponse | null>(null)
  const [selectedSaleForReceipt, setSelectedSaleForReceipt] = useState<SaleResponse | null>(null)

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const addToast = (type: ToastMessage['type'], title: string, message?: string) => {
    const newToast: ToastMessage = {
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      type,
      title,
      message,
    }
    setToasts((prev) => [...prev, newToast])
  }

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }

  // Debounce search input (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim())
      setCurrentPage(0) // Reset to page 0 on new search
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  // Fetch customers
  const fetchCustomers = useCallback(async () => {
    setIsLoading(true)
    setPageError(null)

    const [sortByField, sortDirField] = sortKey.split(':') as [
      'name' | 'createdAt' | 'updatedAt',
      'asc' | 'desc'
    ]

    try {
      const data = await customerApi.getAll({
        query: debouncedQuery || undefined,
        page: currentPage,
        size: pageSize,
        sortBy: sortByField,
        sortDir: sortDirField,
      })
      setCustomersPage(data)
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401 && onSignOut) {
        onSignOut()
        return
      }
      const msg = err instanceof Error ? err.message : 'Failed to fetch customer data.'
      setPageError(msg)
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }, [debouncedQuery, currentPage, pageSize, sortKey, onSignOut])

  // Trigger fetch on query, page, or sort change
  const isFirstMount = useRef(true)
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false
      fetchCustomers()
      return
    }
    fetchCustomers()
  }, [fetchCustomers])

  // Refresh action
  const handleRefresh = async () => {
    setIsRefreshing(true)
    await fetchCustomers()
  }

  // Handle Form Success (Create or Edit)
  const handleFormSuccess = (saved: CustomerResponse, isNew: boolean) => {
    if (isNew) {
      addToast('success', 'Customer Created', `${saved.name} was successfully registered.`)
    } else {
      addToast('success', 'Customer Updated', `${saved.name}'s details were updated.`)
    }
    fetchCustomers()
  }

  // Handle Archive Success
  const handleArchiveSuccess = (_archivedId: number) => {
    addToast('info', 'Customer Archived', 'Customer was archived. Past sales records remain safe.')
    fetchCustomers()
  }

  return (
    <div className="digexa-customers-page">
      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={removeToast} />

      {/* 1. Header */}
      <header className="digexa-customers-header">
        <div className="digexa-customers-header__left">
          <div className="digexa-customers-header__pill">
            <Users size={13} />
            <span>Customer Directory</span>
          </div>
          <h1 className="digexa-customers-header__title">Customers</h1>
          <p className="digexa-customers-header__subtitle">
            Manage customer relationships, track purchase activity, and build loyalty
          </p>
        </div>

        <div className="digexa-customers-header__actions">
          <button
            type="button"
            className="digexa-btn-refresh"
            onClick={handleRefresh}
            disabled={isRefreshing || isLoading}
            title="Refresh customer list"
          >
            <RefreshCw size={15} className={isRefreshing ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            className="digexa-btn-add-customer"
            onClick={() => {
              setCustomerToEdit(null)
              setIsFormModalOpen(true)
            }}
          >
            <UserPlus size={16} />
            <span>+ Add Customer</span>
          </button>
        </div>
      </header>

      {/* 2. Error Banner */}
      {pageError && (
        <div
          style={{
            padding: '1rem 1.25rem',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', color: '#991b1b', fontSize: '0.875rem' }}>
            <AlertTriangle size={18} style={{ flexShrink: 0 }} />
            <span>{pageError}</span>
          </div>
          <button
            type="button"
            className="digexa-btn digexa-btn--sm"
            onClick={fetchCustomers}
            style={{ backgroundColor: '#ffffff', color: '#991b1b', border: '1px solid #fecaca' }}
          >
            <RotateCcw size={14} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* 3. Search & Sorting Bar */}
      <div className="customers-controls-bar">
        {/* Debounced Search */}
        <div className="customers-search-box">
          <Search size={16} style={{ color: '#94a3b8', flexShrink: 0 }} />
          <input
            type="text"
            className="customers-search-input"
            placeholder="Search by name, phone, or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="customers-search-clear"
              onClick={() => setSearchQuery('')}
              title="Clear search"
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Sorting Dropdown */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <label htmlFor="customer-sort" style={{ fontSize: '0.8125rem', color: '#64748b', fontWeight: 500 }}>
            Sort:
          </label>
          <select
            id="customer-sort"
            className="customers-sort-select"
            value={sortKey}
            onChange={(e) => {
              setSortKey(e.target.value as any)
              setCurrentPage(0)
            }}
          >
            <option value="createdAt:desc">Newest First</option>
            <option value="createdAt:asc">Oldest First</option>
            <option value="name:asc">Name (A–Z)</option>
            <option value="name:desc">Name (Z–A)</option>
          </select>
        </div>
      </div>

      {/* 4. Customer List Table */}
      <CustomerListTable
        customersPage={customersPage}
        isLoading={isLoading}
        currentPage={currentPage}
        pageSize={pageSize}
        onPageChange={(newPage) => setCurrentPage(newPage)}
        onPageSizeChange={(newSize) => {
          setPageSize(newSize)
          setCurrentPage(0)
        }}
        onViewDetails={(cust) => setSelectedCustomerForDetails(cust)}
        onEdit={(cust) => {
          setCustomerToEdit(cust)
          setIsFormModalOpen(true)
        }}
        onArchive={(cust) => setCustomerToArchive(cust)}
        onAddNew={() => {
          setCustomerToEdit(null)
          setIsFormModalOpen(true)
        }}
      />

      {/* 5. Add / Edit Customer Modal */}
      <CustomerFormModal
        isOpen={isFormModalOpen}
        customerToEdit={customerToEdit}
        onSuccess={handleFormSuccess}
        onClose={() => {
          setIsFormModalOpen(false)
          setCustomerToEdit(null)
        }}
      />

      {/* 6. Customer Details & History Modal */}
      <CustomerDetailsModal
        isOpen={Boolean(selectedCustomerForDetails)}
        customer={selectedCustomerForDetails}
        onEdit={(cust) => {
          setSelectedCustomerForDetails(null)
          setCustomerToEdit(cust)
          setIsFormModalOpen(true)
        }}
        onArchive={(cust) => {
          setSelectedCustomerForDetails(null)
          setCustomerToArchive(cust)
        }}
        onPrintReceipt={(sale) => setSelectedSaleForReceipt(sale)}
        onClose={() => setSelectedCustomerForDetails(null)}
      />

      {/* 7. Archive Confirmation Modal */}
      <ArchiveCustomerModal
        isOpen={Boolean(customerToArchive)}
        customer={customerToArchive}
        onSuccess={handleArchiveSuccess}
        onClose={() => setCustomerToArchive(null)}
      />

      {/* 8. Receipt Modal for Customer Purchases */}
      {selectedSaleForReceipt && (
        <ReceiptModal
          isOpen={Boolean(selectedSaleForReceipt)}
          sale={selectedSaleForReceipt}
          onClose={() => setSelectedSaleForReceipt(null)}
        />
      )}
    </div>
  )
}

