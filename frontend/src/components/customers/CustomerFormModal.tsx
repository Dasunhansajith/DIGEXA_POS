import React, { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { User, Phone, Mail, MapPin, FileText, X, Check, Loader2, AlertCircle } from 'lucide-react'
import type { CustomerRequest, CustomerResponse } from '../../api/types'
import { customerApi, ApiError } from '../../api/client'

interface CustomerFormModalProps {
  isOpen: boolean
  customerToEdit?: CustomerResponse | null
  onSuccess: (saved: CustomerResponse, isNew: boolean) => void
  onClose: () => void
}

export const CustomerFormModal: React.FC<CustomerFormModalProps> = ({
  isOpen,
  customerToEdit,
  onSuccess,
  onClose,
}) => {
  const isEdit = Boolean(customerToEdit)

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [address, setAddress] = useState('')
  const [notes, setNotes] = useState('')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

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

  // Sync state on open
  useEffect(() => {
    if (isOpen) {
      if (customerToEdit) {
        setName(customerToEdit.name || '')
        setPhone(customerToEdit.phone || '')
        setEmail(customerToEdit.email || '')
        setAddress(customerToEdit.address || '')
        setNotes(customerToEdit.notes || '')
      } else {
        setName('')
        setPhone('')
        setEmail('')
        setAddress('')
        setNotes('')
      }
      setErrorMessage(null)
      setFieldErrors({})
      setIsSubmitting(false)

      setTimeout(() => {
        nameInputRef.current?.focus()
      }, 50)
    }
  }, [isOpen, customerToEdit])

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

  if (!isOpen || typeof document === 'undefined') return null

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {}
    if (!name.trim()) {
      errors.name = 'Customer name is required'
    } else if (name.trim().length > 255) {
      errors.name = 'Name cannot exceed 255 characters'
    }

    if (phone.trim()) {
      const phoneRegex = /^[+0-9\s\-().]{7,25}$/
      if (!phoneRegex.test(phone.trim())) {
        errors.phone = 'Invalid phone number format (7–25 digits, +, - allowed)'
      }
    }

    if (email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(email.trim())) {
        errors.email = 'Invalid email address format'
      } else if (email.trim().length > 255) {
        errors.email = 'Email cannot exceed 255 characters'
      }
    }

    if (address.trim().length > 500) {
      errors.address = 'Address cannot exceed 500 characters'
    }

    if (notes.trim().length > 1000) {
      errors.notes = 'Notes cannot exceed 1000 characters'
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateForm() || isSubmitting) return

    setIsSubmitting(true)
    setErrorMessage(null)

    const payload: CustomerRequest = {
      name: name.trim(),
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      address: address.trim() || undefined,
      notes: notes.trim() || undefined,
    }

    try {
      if (isEdit && customerToEdit) {
        const updated = await customerApi.update(customerToEdit.id, payload)
        onSuccess(updated, false)
      } else {
        const created = await customerApi.create(payload)
        onSuccess(created, true)
      }
      onClose()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message || 'Failed to save customer. Please check the inputs.')
        if (err.fieldErrors) {
          setFieldErrors((prev) => ({ ...prev, ...err.fieldErrors }))
        }
      } else if (err instanceof Error) {
        setErrorMessage(err.message)
      } else {
        setErrorMessage('An unexpected error occurred while saving customer.')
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
        aria-labelledby="customer-form-modal-title"
        style={{ maxWidth: '520px' }}
      >
        {/* Modal Header */}
        <div className="digexa-modal__header">
          <div className="pos-modal__header-content">
            <div className="pos-modal__icon-pill">
              <User size={18} />
            </div>
            <div>
              <h3 id="customer-form-modal-title" className="digexa-modal__title">
                {isEdit ? 'Edit Customer Profile' : 'Add New Customer'}
              </h3>
              <p className="digexa-modal__subtitle">
                {isEdit
                  ? `Update contact and relationship details for #${customerToEdit?.id}`
                  : 'Register a new customer for loyalty tracking & receipt logs'}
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

        {/* Error Alert */}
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
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="digexa-modal__form pos-modal__form">
          {/* Full Name (Required) */}
          <div className="pos-modal__field">
            <label htmlFor="customer-form-name" className="pos-modal__label">
              Full Name <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <div className="pos-modal__input-wrapper">
              <User size={16} className="pos-modal__field-icon" />
              <input
                ref={nameInputRef}
                id="customer-form-name"
                type="text"
                className="pos-modal__input"
                placeholder="e.g. Wishmitha Maduranga"
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: '' }))
                }}
                maxLength={255}
                required
              />
            </div>
            {fieldErrors.name && (
              <span style={{ fontSize: '0.75rem', color: '#ef4444', marginTop: '0.2rem' }}>
                {fieldErrors.name}
              </span>
            )}
          </div>

          {/* Phone (Optional) */}
          <div className="pos-modal__field">
            <label htmlFor="customer-form-phone" className="pos-modal__label">
              Phone Number <span className="pos-modal__optional">(Optional)</span>
            </label>
            <div className="pos-modal__input-wrapper">
              <Phone size={16} className="pos-modal__field-icon" />
              <input
                id="customer-form-phone"
                type="tel"
                className="pos-modal__input"
                placeholder="e.g. +94 77 123 4567"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value)
                  if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: '' }))
                }}
                maxLength={25}
              />
            </div>
            {fieldErrors.phone && (
              <span style={{ fontSize: '0.75rem', color: '#ef4444', marginTop: '0.2rem' }}>
                {fieldErrors.phone}
              </span>
            )}
          </div>

          {/* Email (Optional) */}
          <div className="pos-modal__field">
            <label htmlFor="customer-form-email" className="pos-modal__label">
              Email Address <span className="pos-modal__optional">(Optional)</span>
            </label>
            <div className="pos-modal__input-wrapper">
              <Mail size={16} className="pos-modal__field-icon" />
              <input
                id="customer-form-email"
                type="email"
                className="pos-modal__input"
                placeholder="e.g. customer@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }))
                }}
                maxLength={255}
              />
            </div>
            {fieldErrors.email && (
              <span style={{ fontSize: '0.75rem', color: '#ef4444', marginTop: '0.2rem' }}>
                {fieldErrors.email}
              </span>
            )}
          </div>

          {/* Address (Optional) */}
          <div className="pos-modal__field">
            <label htmlFor="customer-form-address" className="pos-modal__label">
              Address <span className="pos-modal__optional">(Optional)</span>
            </label>
            <div className="pos-modal__input-wrapper">
              <MapPin size={16} className="pos-modal__field-icon" />
              <input
                id="customer-form-address"
                type="text"
                className="pos-modal__input"
                placeholder="e.g. 123 Colombo Road, Kandy"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                maxLength={500}
              />
            </div>
          </div>

          {/* Notes (Optional) */}
          <div className="pos-modal__field">
            <label htmlFor="customer-form-notes" className="pos-modal__label">
              Internal Notes <span className="pos-modal__optional">(Optional)</span>
            </label>
            <div className="pos-modal__input-wrapper" style={{ alignItems: 'flex-start' }}>
              <FileText size={16} className="pos-modal__field-icon" style={{ marginTop: '0.65rem' }} />
              <textarea
                id="customer-form-notes"
                className="pos-modal__input"
                placeholder="Preferences, special discounts or delivery instructions..."
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={1000}
                style={{ resize: 'vertical', minHeight: '60px' }}
              />
            </div>
          </div>

          {/* Modal Footer */}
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
              type="submit"
              className="digexa-btn digexa-btn--primary digexa-btn--sm"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check size={15} />
                  <span>{isEdit ? 'Update Customer' : 'Save Customer'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )

  return createPortal(modalContent, document.body)
}

