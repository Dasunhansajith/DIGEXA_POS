import React, { useState, useEffect } from 'react'
import {
  UserPlus,
  Pencil,
  KeyRound,
  UserX,
  X,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Save,
} from 'lucide-react'
import type { StaffMemberResponse } from '../../api/types'
import { staffApi, ApiError } from '../../api/client'
import { evaluatePasswordStrength, validateStrongPassword } from './passwordUtils'

// =============================================================================
// 1. Add Cashier Modal
// =============================================================================

interface AddCashierModalProps {
  isOpen: boolean
  onClose: () => void
  onCreated: () => Promise<void> | void
  onSuccessToast: (title: string, message?: string) => void
}

export const AddCashierModal: React.FC<AddCashierModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  onSuccessToast,
}) => {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Clear all form fields & secrets on close/open
  useEffect(() => {
    if (!isOpen) {
      setFullName('')
      setEmail('')
      setPassword('')
      setConfirmPassword('')
      setShowPwd(false)
      setShowConfirm(false)
      setFieldErrors({})
      setSubmitError(null)
    }
  }, [isOpen])

  if (!isOpen) return null

  const checks = evaluatePasswordStrength(password)

  const validate = (): boolean => {
    const errors: Record<string, string> = {}
    if (!fullName.trim()) {
      errors.fullName = 'Full name is required.'
    } else if (fullName.trim().length > 255) {
      errors.fullName = 'Full name cannot exceed 255 characters.'
    }

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      errors.email = 'Email address is required.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.'
    } else if (trimmedEmail.length > 255) {
      errors.email = 'Email cannot exceed 255 characters.'
    }

    const pwdError = validateStrongPassword(password)
    if (pwdError) {
      errors.password = pwdError
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm the initial password.'
    } else if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.'
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return
    setSubmitError(null)

    if (!validate()) return

    setIsSubmitting(true)
    try {
      const created = await staffApi.create({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      })
      // Immediately clear sensitive password state
      setPassword('')
      setConfirmPassword('')
      await onCreated()
      onSuccessToast('Cashier Added', `${created.fullName} has been added as an active Cashier.`)
      onClose()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.fieldErrors) setFieldErrors(err.fieldErrors)
        setSubmitError(err.message)
      } else {
        setSubmitError('Failed to create cashier account. Please try again.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="digexa-confirm-backdrop"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        className="digexa-staff-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-cashier-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="digexa-staff-modal__header">
          <h3 id="add-cashier-title" className="digexa-staff-modal__title">
            <UserPlus size={19} color="#059669" />
            <span>Add Cashier Account</span>
          </h3>
          <button
            type="button"
            className="digexa-staff-modal__close"
            onClick={() => !isSubmitting && onClose()}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="digexa-staff-modal__body">
            {submitError && (
              <div className="digexa-settings-banner digexa-settings-banner--error">
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>{submitError}</span>
              </div>
            )}

            <div className="digexa-settings-field">
              <label htmlFor="add-cashier-name" className="digexa-settings-label">
                Full Name <span className="digexa-settings-required">*</span>
              </label>
              <input
                id="add-cashier-name"
                type="text"
                className={`digexa-settings-input ${
                  fieldErrors.fullName ? 'digexa-settings-input--error' : ''
                }`}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value)
                  if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: '' }))
                }}
                placeholder="e.g., Kasun Perera"
                maxLength={255}
                disabled={isSubmitting}
                required
              />
              {fieldErrors.fullName && (
                <span className="digexa-settings-field-error">{fieldErrors.fullName}</span>
              )}
            </div>

            <div className="digexa-settings-field">
              <label htmlFor="add-cashier-email" className="digexa-settings-label">
                Work Email <span className="digexa-settings-required">*</span>
              </label>
              <input
                id="add-cashier-email"
                type="email"
                className={`digexa-settings-input ${
                  fieldErrors.email ? 'digexa-settings-input--error' : ''
                }`}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }))
                }}
                placeholder="e.g., kasun@shop.lk"
                maxLength={255}
                disabled={isSubmitting}
                required
              />
              {fieldErrors.email && (
                <span className="digexa-settings-field-error">{fieldErrors.email}</span>
              )}
            </div>

            <div className="digexa-settings-field">
              <label htmlFor="add-cashier-pwd" className="digexa-settings-label">
                Initial Password <span className="digexa-settings-required">*</span>
              </label>
              <div className="digexa-password-input-wrap">
                <input
                  id="add-cashier-pwd"
                  type={showPwd ? 'text' : 'password'}
                  className={`digexa-settings-input ${
                    fieldErrors.password ? 'digexa-settings-input--error' : ''
                  }`}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }))
                  }}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  maxLength={128}
                  disabled={isSubmitting}
                  required
                />
                <button
                  type="button"
                  className="digexa-password-toggle-btn"
                  onClick={() => setShowPwd((p) => !p)}
                  aria-label={showPwd ? 'Hide initial password' : 'Show initial password'}
                >
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {fieldErrors.password && (
                <span className="digexa-settings-field-error">{fieldErrors.password}</span>
              )}
            </div>

            <div className="digexa-settings-field">
              <label htmlFor="add-cashier-confirm" className="digexa-settings-label">
                Confirm Password <span className="digexa-settings-required">*</span>
              </label>
              <div className="digexa-password-input-wrap">
                <input
                  id="add-cashier-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  className={`digexa-settings-input ${
                    fieldErrors.confirmPassword ? 'digexa-settings-input--error' : ''
                  }`}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value)
                    if (fieldErrors.confirmPassword) {
                      setFieldErrors((p) => ({ ...p, confirmPassword: '' }))
                    }
                  }}
                  placeholder="Re-enter initial password"
                  autoComplete="new-password"
                  maxLength={128}
                  disabled={isSubmitting}
                  required
                />
                <button
                  type="button"
                  className="digexa-password-toggle-btn"
                  onClick={() => setShowConfirm((p) => !p)}
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {fieldErrors.confirmPassword && (
                <span className="digexa-settings-field-error">{fieldErrors.confirmPassword}</span>
              )}
            </div>

            <div className="digexa-password-rules" aria-live="polite">
              <span
                className={`digexa-password-rule ${
                  checks.minLength ? 'digexa-password-rule--met' : ''
                }`}
              >
                <CheckCircle2 size={14} /> 8–128 chars
              </span>
              <span
                className={`digexa-password-rule ${
                  checks.hasUpper ? 'digexa-password-rule--met' : ''
                }`}
              >
                <CheckCircle2 size={14} /> Uppercase
              </span>
              <span
                className={`digexa-password-rule ${
                  checks.hasLower ? 'digexa-password-rule--met' : ''
                }`}
              >
                <CheckCircle2 size={14} /> Lowercase
              </span>
              <span
                className={`digexa-password-rule ${
                  checks.hasDigit ? 'digexa-password-rule--met' : ''
                }`}
              >
                <CheckCircle2 size={14} /> Number
              </span>
            </div>
          </div>

          <div className="digexa-staff-modal__footer">
            <button
              type="button"
              className="digexa-settings-btn digexa-settings-btn--secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="digexa-settings-btn digexa-settings-btn--primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={15} className="digexa-spin" />
                  <span>Creating...</span>
                </>
              ) : (
                <>
                  <UserPlus size={15} />
                  <span>Create Cashier</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// =============================================================================
// 2. Edit Cashier Modal
// =============================================================================

interface EditCashierModalProps {
  cashier: StaffMemberResponse | null
  onClose: () => void
  onUpdated: () => Promise<void> | void
  onSuccessToast: (title: string, message?: string) => void
}

export const EditCashierModal: React.FC<EditCashierModalProps> = ({
  cashier,
  onClose,
  onUpdated,
  onSuccessToast,
}) => {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (cashier) {
      setFullName(cashier.fullName || '')
      setEmail(cashier.email || '')
      setFieldErrors({})
      setSubmitError(null)
    }
  }, [cashier])

  if (!cashier) return null

  const validate = (): boolean => {
    const errors: Record<string, string> = {}
    if (!fullName.trim()) {
      errors.fullName = 'Full name is required.'
    } else if (fullName.trim().length > 255) {
      errors.fullName = 'Full name cannot exceed 255 characters.'
    }

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      errors.email = 'Email address is required.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.'
    } else if (trimmedEmail.length > 255) {
      errors.email = 'Email cannot exceed 255 characters.'
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return
    setSubmitError(null)

    if (!validate()) return

    setIsSubmitting(true)
    try {
      const updated = await staffApi.update(cashier.id, {
        fullName: fullName.trim(),
        email: email.trim(),
      })
      await onUpdated()
      onSuccessToast('Cashier Updated', `Updated details for ${updated.fullName}.`)
      onClose()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.fieldErrors) setFieldErrors(err.fieldErrors)
        setSubmitError(err.message)
      } else {
        setSubmitError('Failed to update cashier details. Please try again.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="digexa-confirm-backdrop"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        className="digexa-staff-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-cashier-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="digexa-staff-modal__header">
          <h3 id="edit-cashier-title" className="digexa-staff-modal__title">
            <Pencil size={18} color="#059669" />
            <span>Edit Cashier Details</span>
          </h3>
          <button
            type="button"
            className="digexa-staff-modal__close"
            onClick={() => !isSubmitting && onClose()}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="digexa-staff-modal__body">
            {submitError && (
              <div className="digexa-settings-banner digexa-settings-banner--error">
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>{submitError}</span>
              </div>
            )}

            <div className="digexa-settings-field">
              <label htmlFor="edit-cashier-name" className="digexa-settings-label">
                Full Name <span className="digexa-settings-required">*</span>
              </label>
              <input
                id="edit-cashier-name"
                type="text"
                className={`digexa-settings-input ${
                  fieldErrors.fullName ? 'digexa-settings-input--error' : ''
                }`}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value)
                  if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: '' }))
                }}
                maxLength={255}
                disabled={isSubmitting}
                required
              />
              {fieldErrors.fullName && (
                <span className="digexa-settings-field-error">{fieldErrors.fullName}</span>
              )}
            </div>

            <div className="digexa-settings-field">
              <label htmlFor="edit-cashier-email" className="digexa-settings-label">
                Work Email <span className="digexa-settings-required">*</span>
              </label>
              <input
                id="edit-cashier-email"
                type="email"
                className={`digexa-settings-input ${
                  fieldErrors.email ? 'digexa-settings-input--error' : ''
                }`}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }))
                }}
                maxLength={255}
                disabled={isSubmitting}
                required
              />
              {fieldErrors.email && (
                <span className="digexa-settings-field-error">{fieldErrors.email}</span>
              )}
            </div>

            <div className="digexa-settings-field">
              <label htmlFor="edit-cashier-role" className="digexa-settings-label">
                Role (Read-Only)
              </label>
              <input
                id="edit-cashier-role"
                type="text"
                className="digexa-settings-input"
                value={cashier.role}
                disabled
                readOnly
              />
            </div>
          </div>

          <div className="digexa-staff-modal__footer">
            <button
              type="button"
              className="digexa-settings-btn digexa-settings-btn--secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="digexa-settings-btn digexa-settings-btn--primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={15} className="digexa-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save size={15} />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// =============================================================================
// 3. Reset Cashier Password Modal
// =============================================================================

interface ResetCashierPasswordModalProps {
  cashier: StaffMemberResponse | null
  onClose: () => void
  onResetComplete: () => Promise<void> | void
  onSuccessToast: (title: string, message?: string) => void
}

export const ResetCashierPasswordModal: React.FC<ResetCashierPasswordModalProps> = ({
  cashier,
  onClose,
  onResetComplete,
  onSuccessToast,
}) => {
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    setNewPassword('')
    setConfirmPassword('')
    setShowPwd(false)
    setShowConfirm(false)
    setFieldErrors({})
    setSubmitError(null)
  }, [cashier])

  if (!cashier) return null

  const checks = evaluatePasswordStrength(newPassword)

  const validate = (): boolean => {
    const errors: Record<string, string> = {}
    const pwdErr = validateStrongPassword(newPassword)
    if (pwdErr) {
      errors.newPassword = pwdErr
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm the temporary password.'
    } else if (confirmPassword !== newPassword) {
      errors.confirmPassword = 'Passwords do not match.'
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return
    setSubmitError(null)

    if (!validate()) return

    setIsSubmitting(true)
    try {
      await staffApi.resetPassword(cashier.id, { newPassword })
      // Immediately scrub passwords from state
      setNewPassword('')
      setConfirmPassword('')
      await onResetComplete()
      onSuccessToast(
        'Password Reset',
        `${cashier.fullName} will be required to change their password at next login.`
      )
      onClose()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.fieldErrors) setFieldErrors(err.fieldErrors)
        setSubmitError(err.message)
      } else {
        setSubmitError('Failed to reset cashier password. Please try again.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="digexa-confirm-backdrop"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        className="digexa-staff-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-cashier-pwd-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="digexa-staff-modal__header">
          <h3 id="reset-cashier-pwd-title" className="digexa-staff-modal__title">
            <KeyRound size={18} color="#059669" />
            <span>Reset Cashier Password</span>
          </h3>
          <button
            type="button"
            className="digexa-staff-modal__close"
            onClick={() => !isSubmitting && onClose()}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="digexa-staff-modal__body">
            <div className="digexa-settings-banner digexa-settings-banner--info">
              <span>
                Set a temporary password for <strong>{cashier.fullName}</strong> ({cashier.email}).
                They will be required to set a new personal password immediately upon their next
                sign-in.
              </span>
            </div>

            {submitError && (
              <div className="digexa-settings-banner digexa-settings-banner--error">
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>{submitError}</span>
              </div>
            )}

            <div className="digexa-settings-field">
              <label htmlFor="reset-temp-pwd" className="digexa-settings-label">
                New Temporary Password <span className="digexa-settings-required">*</span>
              </label>
              <div className="digexa-password-input-wrap">
                <input
                  id="reset-temp-pwd"
                  type={showPwd ? 'text' : 'password'}
                  className={`digexa-settings-input ${
                    fieldErrors.newPassword ? 'digexa-settings-input--error' : ''
                  }`}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value)
                    if (fieldErrors.newPassword) setFieldErrors((p) => ({ ...p, newPassword: '' }))
                  }}
                  placeholder="Enter temporary password"
                  autoComplete="new-password"
                  maxLength={128}
                  disabled={isSubmitting}
                  required
                />
                <button
                  type="button"
                  className="digexa-password-toggle-btn"
                  onClick={() => setShowPwd((p) => !p)}
                  aria-label={showPwd ? 'Hide temporary password' : 'Show temporary password'}
                >
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {fieldErrors.newPassword && (
                <span className="digexa-settings-field-error">{fieldErrors.newPassword}</span>
              )}
            </div>

            <div className="digexa-settings-field">
              <label htmlFor="reset-temp-confirm" className="digexa-settings-label">
                Confirm Temporary Password <span className="digexa-settings-required">*</span>
              </label>
              <div className="digexa-password-input-wrap">
                <input
                  id="reset-temp-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  className={`digexa-settings-input ${
                    fieldErrors.confirmPassword ? 'digexa-settings-input--error' : ''
                  }`}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value)
                    if (fieldErrors.confirmPassword) {
                      setFieldErrors((p) => ({ ...p, confirmPassword: '' }))
                    }
                  }}
                  placeholder="Confirm temporary password"
                  autoComplete="new-password"
                  maxLength={128}
                  disabled={isSubmitting}
                  required
                />
                <button
                  type="button"
                  className="digexa-password-toggle-btn"
                  onClick={() => setShowConfirm((p) => !p)}
                  aria-label={
                    showConfirm
                      ? 'Hide confirm temporary password'
                      : 'Show confirm temporary password'
                  }
                >
                  {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {fieldErrors.confirmPassword && (
                <span className="digexa-settings-field-error">{fieldErrors.confirmPassword}</span>
              )}
            </div>

            <div className="digexa-password-rules" aria-live="polite">
              <span
                className={`digexa-password-rule ${
                  checks.minLength ? 'digexa-password-rule--met' : ''
                }`}
              >
                <CheckCircle2 size={14} /> 8–128 chars
              </span>
              <span
                className={`digexa-password-rule ${
                  checks.hasUpper ? 'digexa-password-rule--met' : ''
                }`}
              >
                <CheckCircle2 size={14} /> Uppercase
              </span>
              <span
                className={`digexa-password-rule ${
                  checks.hasLower ? 'digexa-password-rule--met' : ''
                }`}
              >
                <CheckCircle2 size={14} /> Lowercase
              </span>
              <span
                className={`digexa-password-rule ${
                  checks.hasDigit ? 'digexa-password-rule--met' : ''
                }`}
              >
                <CheckCircle2 size={14} /> Number
              </span>
            </div>
          </div>

          <div className="digexa-staff-modal__footer">
            <button
              type="button"
              className="digexa-settings-btn digexa-settings-btn--secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="digexa-settings-btn digexa-settings-btn--primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={15} className="digexa-spin" />
                  <span>Resetting...</span>
                </>
              ) : (
                <>
                  <KeyRound size={15} />
                  <span>Set Temporary Password</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// =============================================================================
// 4. Deactivate Confirmation Modal
// =============================================================================

interface DeactivateConfirmModalProps {
  cashier: StaffMemberResponse | null
  isProcessing: boolean
  onCancel: () => void
  onConfirm: () => void
}

export const DeactivateConfirmModal: React.FC<DeactivateConfirmModalProps> = ({
  cashier,
  isProcessing,
  onCancel,
  onConfirm,
}) => {
  if (!cashier) return null

  return (
    <div
      className="digexa-confirm-backdrop"
      onClick={() => !isProcessing && onCancel()}
    >
      <div
        className="digexa-confirm-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="deactivate-cashier-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="digexa-confirm-modal__body">
          <div className="digexa-confirm-modal__header">
            <div className="digexa-confirm-modal__icon">
              <UserX size={20} />
            </div>
            <h3 id="deactivate-cashier-title" className="digexa-confirm-modal__title">
              Deactivate Cashier Account?
            </h3>
          </div>
          <p className="digexa-confirm-modal__text">
            Are you sure you want to deactivate <strong>{cashier.fullName}</strong> ({cashier.email}
            )? They will immediately lose access to all active sessions and will be unable to sign
            in until you re-activate their account.
          </p>
        </div>
        <div className="digexa-confirm-modal__footer">
          <button
            type="button"
            className="digexa-settings-btn digexa-settings-btn--secondary"
            onClick={onCancel}
            disabled={isProcessing}
          >
            Cancel
          </button>
          <button
            type="button"
            className="digexa-settings-btn digexa-settings-btn--danger"
            onClick={onConfirm}
            disabled={isProcessing}
          >
            {isProcessing ? (
              <>
                <Loader2 size={15} className="digexa-spin" />
                <span>Deactivating...</span>
              </>
            ) : (
              <>
                <UserX size={15} />
                <span>Yes, Deactivate</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

