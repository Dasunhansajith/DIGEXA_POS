import React, { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { User, Phone, X, Check, Trash2, UserCheck, Search, Loader2, Sparkles } from 'lucide-react'
import type { POSCustomerInfo } from './types'
import type { CustomerResponse } from '../../api/types'
import { customerApi } from '../../api/client'

interface CustomerModalProps {
  isOpen: boolean
  customerInfo: POSCustomerInfo
  onSave: (info: POSCustomerInfo) => void
  onClear: () => void
  onClose: () => void
}

export const CustomerModal: React.FC<CustomerModalProps> = ({
  isOpen,
  customerInfo,
  onSave,
  onClear,
  onClose,
}) => {
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | undefined>(customerInfo.customerId)
  const [name, setName] = useState(customerInfo.name || '')
  const [phone, setPhone] = useState(customerInfo.phone || '')

  // Search registered customers
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<CustomerResponse[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [activeTab, setActiveTab] = useState<'search' | 'manual'>('search')

  const searchInputRef = useRef<HTMLInputElement>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)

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

  // Sync internal state when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedCustomerId(customerInfo.customerId)
      setName(customerInfo.name || '')
      setPhone(customerInfo.phone || '')
      setSearchQuery('')
      setSearchResults([])
      setActiveTab(customerInfo.customerId ? 'search' : customerInfo.name ? 'manual' : 'search')

      setTimeout(() => {
        if (customerInfo.customerId || !customerInfo.name) {
          searchInputRef.current?.focus()
        } else {
          nameInputRef.current?.focus()
        }
      }, 50)
    }
  }, [isOpen, customerInfo])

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

  // Debounced search for registered customers
  const searchCustomers = useCallback(async (q: string) => {
    if (!q || q.trim().length < 2) {
      setSearchResults([])
      setIsSearching(false)
      return
    }
    setIsSearching(true)
    try {
      const res = await customerApi.getAll({ query: q.trim(), size: 5 })
      setSearchResults(res.content || [])
    } catch {
      setSearchResults([])
    } finally {
      setIsSearching(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery.trim().length >= 2) {
        searchCustomers(searchQuery)
      } else {
        setSearchResults([])
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [searchQuery, searchCustomers])

  if (!isOpen || typeof document === 'undefined') return null

  const handleSelectCustomer = (cust: CustomerResponse) => {
    setSelectedCustomerId(cust.id)
    setName(cust.name)
    setPhone(cust.phone || '')
    setSearchQuery('')
    setSearchResults([])
  }

  const handleClearSelection = () => {
    setSelectedCustomerId(undefined)
    setName('')
    setPhone('')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave({
      customerId: selectedCustomerId,
      name: name.trim(),
      phone: phone.trim(),
    })
    onClose()
  }

  const handleClear = () => {
    setSelectedCustomerId(undefined)
    setName('')
    setPhone('')
    onClear()
    onClose()
  }

  const hasExistingCustomer = Boolean(customerInfo.customerId || customerInfo.name || customerInfo.phone)

  const modalContent = (
    <div
      className="digexa-modal-backdrop pos-modal-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="digexa-modal digexa-modal--sm pos-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-modal-title"
        aria-describedby="customer-modal-desc"
        style={{ maxWidth: '480px' }}
      >
        {/* Modal Header */}
        <div className="digexa-modal__header">
          <div className="pos-modal__header-content">
            <div className="pos-modal__icon-pill">
              <User size={18} />
            </div>
            <div>
              <h3 id="customer-modal-title" className="digexa-modal__title">
                {hasExistingCustomer ? 'Order Customer' : 'Assign Customer'}
              </h3>
              <p id="customer-modal-desc" className="digexa-modal__subtitle">
                Link this sale to a registered profile or walk-in guest
              </p>
            </div>
          </div>
          <button
            type="button"
            className="digexa-modal__close-btn"
            onClick={onClose}
            aria-label="Close customer modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Toggle: Registered Search vs Manual Walk-in */}
        <div style={{ display: 'flex', gap: '0.5rem', padding: '0.75rem 1.25rem 0 1.25rem' }}>
          <button
            type="button"
            onClick={() => setActiveTab('search')}
            style={{
              flex: 1,
              padding: '0.45rem 0.75rem',
              borderRadius: '8px',
              fontSize: '0.8125rem',
              fontWeight: 600,
              border: activeTab === 'search' ? '1px solid #10b981' : '1px solid #e2e8f0',
              backgroundColor: activeTab === 'search' ? '#ecfdf5' : '#f8fafc',
              color: activeTab === 'search' ? '#047857' : '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.35rem',
              transition: 'all 0.15s ease',
            }}
          >
            <Search size={14} />
            <span>Search Customer</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            style={{
              flex: 1,
              padding: '0.45rem 0.75rem',
              borderRadius: '8px',
              fontSize: '0.8125rem',
              fontWeight: 600,
              border: activeTab === 'manual' ? '1px solid #10b981' : '1px solid #e2e8f0',
              backgroundColor: activeTab === 'manual' ? '#ecfdf5' : '#f8fafc',
              color: activeTab === 'manual' ? '#047857' : '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.35rem',
              transition: 'all 0.15s ease',
            }}
          >
            <User size={14} />
            <span>Walk-in / Manual</span>
          </button>
        </div>

        {/* Selected Customer Banner */}
        {selectedCustomerId && (
          <div
            style={{
              margin: '0.75rem 1.25rem 0',
              padding: '0.625rem 0.875rem',
              backgroundColor: '#f0fdf4',
              border: '1px solid #a7f3d0',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  backgroundColor: '#10b981',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.75rem',
                }}
              >
                ✓
              </div>
              <div>
                <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#065f46' }}>
                  {name} <span style={{ fontSize: '0.7rem', fontWeight: 500, color: '#059669' }}>#C{selectedCustomerId}</span>
                </div>
                {phone && (
                  <div style={{ fontSize: '0.75rem', color: '#047857' }}>{phone}</div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={handleClearSelection}
              style={{
                background: 'none',
                border: 'none',
                color: '#059669',
                cursor: 'pointer',
                fontSize: '0.75rem',
                fontWeight: 600,
                padding: '0.2rem 0.4rem',
                borderRadius: '4px',
              }}
              title="Switch to Walk-in"
            >
              Change
            </button>
          </div>
        )}

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="digexa-modal__form pos-modal__form">
          {activeTab === 'search' && !selectedCustomerId && (
            <div className="pos-modal__field">
              <label htmlFor="pos-customer-search" className="pos-modal__label">
                Search Registered Customers
              </label>
              <div className="pos-modal__input-wrapper">
                <Search size={16} className="pos-modal__field-icon" />
                <input
                  ref={searchInputRef}
                  id="pos-customer-search"
                  type="text"
                  className="pos-modal__input"
                  placeholder="Type name, phone or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoComplete="off"
                />
                {isSearching && (
                  <Loader2 size={16} className="animate-spin" style={{ color: '#10b981', marginRight: '0.5rem' }} />
                )}
              </div>

              {/* Search dropdown results */}
              {searchResults.length > 0 && (
                <div
                  style={{
                    marginTop: '0.35rem',
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                    maxHeight: '180px',
                    overflowY: 'auto',
                  }}
                >
                  {searchResults.map((cust) => (
                    <div
                      key={cust.id}
                      onClick={() => handleSelectCustomer(cust)}
                      style={{
                        padding: '0.6rem 0.75rem',
                        cursor: 'pointer',
                        borderBottom: '1px solid #f1f5f9',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        transition: 'background-color 0.1s',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f0fdf4')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#ffffff')}
                    >
                      <div>
                        <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#0f172a' }}>
                          {cust.name}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          {cust.phone || cust.email || 'No contact info'}
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          color: '#059669',
                          backgroundColor: '#ecfdf5',
                          padding: '0.2rem 0.5rem',
                          borderRadius: '6px',
                        }}
                      >
                        Select
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {searchQuery.trim().length >= 2 && !isSearching && searchResults.length === 0 && (
                <div
                  style={{
                    padding: '0.6rem 0.75rem',
                    fontSize: '0.75rem',
                    color: '#94a3b8',
                    textAlign: 'center',
                  }}
                >
                  No registered customer found. Use "Walk-in / Manual" tab to enter name directly.
                </div>
              )}
            </div>
          )}

          {/* Manual inputs: shown either in 'manual' tab or when customer is selected */}
          {(activeTab === 'manual' || selectedCustomerId) && (
            <>
              <div className="pos-modal__field">
                <label htmlFor="pos-customer-name" className="pos-modal__label">
                  Customer Name
                </label>
                <div className="pos-modal__input-wrapper">
                  <User size={16} className="pos-modal__field-icon" />
                  <input
                    ref={nameInputRef}
                    id="pos-customer-name"
                    type="text"
                    className="pos-modal__input"
                    placeholder="e.g. Kasun Fernando"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={80}
                  />
                </div>
              </div>

              <div className="pos-modal__field">
                <label htmlFor="pos-customer-phone" className="pos-modal__label">
                  Phone Number <span className="pos-modal__optional">(Optional)</span>
                </label>
                <div className="pos-modal__input-wrapper">
                  <Phone size={16} className="pos-modal__field-icon" />
                  <input
                    id="pos-customer-phone"
                    type="tel"
                    className="pos-modal__input"
                    placeholder="e.g. 077 123 4567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    maxLength={25}
                  />
                </div>
              </div>
            </>
          )}

          {/* Quick tips */}
          <div className="pos-modal__tip">
            {selectedCustomerId ? (
              <>
                <Sparkles size={14} style={{ color: '#10b981' }} />
                <span>Linked to customer profile #C{selectedCustomerId}. Sale will be tracked in customer history.</span>
              </>
            ) : (
              <>
                <UserCheck size={14} />
                <span>Customer snapshot will be attached to receipt & sales log.</span>
              </>
            )}
          </div>

          {/* Modal Footer Actions */}
          <div className="digexa-modal__footer pos-modal__footer">
            {hasExistingCustomer && (
              <button
                type="button"
                className="pos-modal__btn-danger"
                onClick={handleClear}
                title="Remove customer from current order"
              >
                <Trash2 size={15} />
                <span>Clear</span>
              </button>
            )}

            <div className="pos-modal__actions-right">
              <button
                type="button"
                className="digexa-btn digexa-btn--secondary digexa-btn--sm"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="digexa-btn digexa-btn--primary digexa-btn--sm"
              >
                <Check size={15} />
                <span>Save Customer</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )

  return createPortal(modalContent, document.body)
}
