import React, { useState } from 'react'
import {
  KeyRound,
  ShieldAlert,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  LogOut,
} from 'lucide-react'
import { BrandLogo } from '../common/BrandLogo'
import type { AuthUser } from '../../api/types'
import { userProfileApi, ApiError } from '../../api/client'
import { evaluatePasswordStrength, validateStrongPassword } from '../settings/passwordUtils'
import '../../styles/settings.css'

interface ForcePasswordChangeScreenProps {
  user: AuthUser
  onPasswordChanged: () => Promise<void> | void
  onSignOut: () => void
}

export const ForcePasswordChangeScreen: React.FC<ForcePasswordChangeScreenProps> = ({
  user,
  onPasswordChanged,
  onSignOut,
}) => {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const checks = evaluatePasswordStrength(newPassword)

  const validate = (): boolean => {
    const errors: Record<string, string> = {}

    if (!currentPassword) {
      errors.currentPassword = 'Your current temporary password is required.'
    }

    const pwdErr = validateStrongPassword(newPassword)
    if (pwdErr) {
      errors.newPassword = pwdErr
    } else if (newPassword === currentPassword) {
      errors.newPassword = 'New password must be different from your temporary password.'
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password.'
    } else if (confirmPassword !== newPassword) {
      errors.confirmPassword = 'New password and confirmation do not match.'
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
      await userProfileApi.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      })

      // Clear sensitive values immediately before leaving screen
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      await onPasswordChanged()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.fieldErrors) setFieldErrors(err.fieldErrors)
        setSubmitError(err.message)
      } else {
        setSubmitError('Failed to update your password. Please try again.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="digexa-force-pwd-shell">
      <div className="digexa-force-pwd-card" role="region" aria-labelledby="force-pwd-title">
        <div className="digexa-force-pwd-card__header">
          <div className="digexa-force-pwd-card__top">
            <BrandLogo size="md" />
            <span className="digexa-force-pwd-card__badge">
              <ShieldAlert size={13} />
              <span>Action Required</span>
            </span>
          </div>

          <h1 id="force-pwd-title" className="digexa-force-pwd-card__title">
            Change Temporary Password
          </h1>
          <p className="digexa-force-pwd-card__desc">
            Hello <strong>{user.fullName}</strong> ({user.email}). Your shop owner reset your
            password. Please create a new personal password before accessing the DIGEXA POS
            workspace.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="digexa-force-pwd-card__body">
            {submitError && (
              <div className="digexa-settings-banner digexa-settings-banner--error">
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>{submitError}</span>
              </div>
            )}

            <div className="digexa-settings-field">
              <label htmlFor="force-current-pwd" className="digexa-settings-label">
                Temporary (Current) Password <span className="digexa-settings-required">*</span>
              </label>
              <div className="digexa-password-input-wrap">
                <input
                  id="force-current-pwd"
                  type={showCurrent ? 'text' : 'password'}
                  className={`digexa-settings-input ${
                    fieldErrors.currentPassword ? 'digexa-settings-input--error' : ''
                  }`}
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value)
                    if (fieldErrors.currentPassword) {
                      setFieldErrors((p) => ({ ...p, currentPassword: '' }))
                    }
                  }}
                  placeholder="Enter the temporary password provided by your owner"
                  autoComplete="current-password"
                  disabled={isSubmitting}
                  required
                />
                <button
                  type="button"
                  className="digexa-password-toggle-btn"
                  onClick={() => setShowCurrent((p) => !p)}
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                >
                  {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {fieldErrors.currentPassword && (
                <span className="digexa-settings-field-error">{fieldErrors.currentPassword}</span>
              )}
            </div>

            <div className="digexa-settings-field">
              <label htmlFor="force-new-pwd" className="digexa-settings-label">
                New Personal Password <span className="digexa-settings-required">*</span>
              </label>
              <div className="digexa-password-input-wrap">
                <input
                  id="force-new-pwd"
                  type={showNew ? 'text' : 'password'}
                  className={`digexa-settings-input ${
                    fieldErrors.newPassword ? 'digexa-settings-input--error' : ''
                  }`}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value)
                    if (fieldErrors.newPassword) setFieldErrors((p) => ({ ...p, newPassword: '' }))
                  }}
                  placeholder="Create a strong new password"
                  autoComplete="new-password"
                  maxLength={128}
                  disabled={isSubmitting}
                  required
                />
                <button
                  type="button"
                  className="digexa-password-toggle-btn"
                  onClick={() => setShowNew((p) => !p)}
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                >
                  {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {fieldErrors.newPassword && (
                <span className="digexa-settings-field-error">{fieldErrors.newPassword}</span>
              )}
            </div>

            <div className="digexa-settings-field">
              <label htmlFor="force-confirm-pwd" className="digexa-settings-label">
                Confirm New Password <span className="digexa-settings-required">*</span>
              </label>
              <div className="digexa-password-input-wrap">
                <input
                  id="force-confirm-pwd"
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
                  placeholder="Re-enter your new password"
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
                <CheckCircle2 size={14} /> 8–128 characters
              </span>
              <span
                className={`digexa-password-rule ${
                  checks.hasUpper ? 'digexa-password-rule--met' : ''
                }`}
              >
                <CheckCircle2 size={14} /> Uppercase letter
              </span>
              <span
                className={`digexa-password-rule ${
                  checks.hasLower ? 'digexa-password-rule--met' : ''
                }`}
              >
                <CheckCircle2 size={14} /> Lowercase letter
              </span>
              <span
                className={`digexa-password-rule ${
                  checks.hasDigit ? 'digexa-password-rule--met' : ''
                }`}
              >
                <CheckCircle2 size={14} /> Number (0–9)
              </span>
            </div>
          </div>

          <div className="digexa-force-pwd-card__footer">
            <button
              type="button"
              className="digexa-settings-btn digexa-settings-btn--secondary"
              onClick={onSignOut}
              disabled={isSubmitting}
            >
              <LogOut size={15} />
              <span>Sign Out</span>
            </button>

            <button
              type="submit"
              className="digexa-settings-btn digexa-settings-btn--primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={15} className="digexa-spin" />
                  <span>Updating Password...</span>
                </>
              ) : (
                <>
                  <KeyRound size={15} />
                  <span>Set Password &amp; Continue</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}

