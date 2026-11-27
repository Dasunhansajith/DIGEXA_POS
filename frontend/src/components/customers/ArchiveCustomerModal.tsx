import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Archive, X, AlertTriangle, Loader2 } from 'lucide-react'
import type { CustomerResponse } from '../../api/types'
import { customerApi, ApiError } from '../../api/client'

interface ArchiveCustomerModalProps {
  isOpen: boolean
  customer: CustomerResponse | null
  onSuccess: (archivedCustomerId: number) => void
  onClose: () => void
}

export const ArchiveCustomerModal: React.FC<ArchiveCustomerModalProps> = ({
  isOpen,
  customer,
  onSuccess,
  onClose,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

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

  // Reset state on open
  useEffect(() => {
    if (isOpen) {
      setIsSubmitting(false)
      setErrorMessage(null)
    }
  }, [isOpen])

  // Handle ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isSubmitting) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isSubmitting, onClose])

  if (!isOpen || !customer || typeof document === 'undefined') return null

  const handleArchive = async () => {
    setIsSubmitting(true)
    setErrorMessage(null)
    try {
      await customerApi.archive(customer.id)
      onSuccess(customer.id)
      onClose()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message || 'Failed to archive customer.')
      } else if (err instanceof Error) {
        setErrorMessage(err.message)
      } else {
        setErrorMessage('An unexpected error occurred while archiving customer.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const modalContent = (
    <div
      className="digexa-modal-backdrop pos-modal-backdrop"
      onClick={() => {
        if (!isSubmitting) onClose()
      }}
      role="presentation"
    >
      <div
        className="digexa-modal pos-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="archive-modal-title"
        style={{ maxWidth: '460px' }}
      >
        <div className="digexa-modal__header">
          <div className="pos-modal__header-content">
            <div
              className="pos-modal__icon-pill"
              style={{ backgroundColor: '#fff1f2', color: '#be123c' }}
            >
              <AlertTriangle size={18} />
            </div>
            <div>
              <h3 id="archive-modal-title" className="digexa-modal__title">
                Archive Customer
              </h3>
              <p className="digexa-modal__subtitle">
                Deactivate customer from active directories
              </p>
            </div>
          </div>
          <button
            type="button"
            className="digexa-modal__close-btn"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {errorMessage && (
          <div
            style={{
              margin: '1rem 1.25rem 0',
              padding: '0.75rem 1rem',
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '10px',
              color: '#991b1b',
              fontSize: '0.8125rem',
            }}
          >
            {errorMessage}
          </div>
        )}

        <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#334155', lineHeight: 1.5 }}>
            Are you sure you want to archive <strong>{customer.name}</strong> (ID: #C{customer.id})?
          </p>

          <div
            style={{
              padding: '0.875rem 1rem',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              fontSize: '0.8125rem',
              color: '#475569',
              lineHeight: 1.5,
            }}
          >
            <strong style={{ color: '#0f172a', display: 'block', marginBottom: '0.25rem' }}>
              ℹ️ Historical Records Preserved:
            </strong>
            This customer will be hidden from the active customer directory and checkout suggestions. All historical sales, past orders, receipts, and revenue analytics remain permanently safe and intact.
          </div>
        </div>

        <div className="digexa-modal__footer pos-modal__footer">
          <button
            type="button"
            className="digexa-btn digexa-btn--secondary digexa-btn--sm"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>

          <button
            type="button"
            className="digexa-btn digexa-btn--sm"
            style={{
              backgroundColor: '#be123c',
              color: '#ffffff',
              border: '1px solid #9f1239',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
            onClick={handleArchive}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>Archiving...</span>
              </>
            ) : (
              <>
                <Archive size={15} />
                <span>Archive Customer</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )

  return createPortal(modalContent, document.body)
}

