import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  User as UserIcon,
  Upload,
  Trash2,
  Save,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Loader2,
  RotateCcw,
  Image as ImageIcon,
  X,
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  Calendar,
} from 'lucide-react'
import type {
  AuthUser,
  UserProfileResponse,
  UpdateUserProfileRequest,
  ChangePasswordRequest,
} from '../../api/types'
import { userProfileApi, ApiError } from '../../api/client'
import type { ToastType } from '../common/Toast'
import { evaluatePasswordStrength, validateStrongPassword } from './passwordUtils'

interface MyProfileSectionProps {
  user: AuthUser | null
  userProfile: UserProfileResponse | null
  userPhotoUrl: string | null
  onUserProfileUpdated: (profile: UserProfileResponse) => void
  onUserPhotoUpdated: (hasPhoto: boolean) => Promise<void>
  onToast: (type: ToastType, title: string, message?: string) => void
}

const MAX_PHOTO_SIZE_BYTES = 2 * 1024 * 1024 // 2 MB
const ACCEPTED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const ACCEPTED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp']

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

const getInitials = (name?: string): string => {
  if (!name) return 'ME'
  return name
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

const formatCreatedDate = (isoString?: string | null): string => {
  if (!isoString) return '—'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export const MyProfileSection: React.FC<MyProfileSectionProps> = ({
  user,
  userProfile: initialParentProfile,
  userPhotoUrl,
  onUserProfileUpdated,
  onUserPhotoUpdated,
  onToast,
}) => {
  const [profile, setProfile] = useState<UserProfileResponse | null>(initialParentProfile)
  const [formState, setFormState] = useState<UpdateUserProfileRequest>({
    fullName: initialParentProfile?.fullName || user?.fullName || '',
    email: initialParentProfile?.email || user?.email || '',
  })
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  // Loading & Mutation States
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null)

  // Photo Upload / Preview / Remove States
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [selectedPhotoFile, setSelectedPhotoFile] = useState<File | null>(null)
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [isUploadingPhoto, setIsUploadingPhoto] = useState<boolean>(false)
  const [isRemovingPhoto, setIsRemovingPhoto] = useState<boolean>(false)
  const [isRemoveModalOpen, setIsRemoveModalOpen] = useState<boolean>(false)

  // Change Password States
  const [passwordForm, setPasswordForm] = useState<ChangePasswordRequest>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({})
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [passwordSaveError, setPasswordSaveError] = useState<string | null>(null)
  const [passwordSaveSuccess, setPasswordSaveSuccess] = useState<string | null>(null)

  const onUserProfileUpdatedRef = useRef(onUserProfileUpdated)
  useEffect(() => {
    onUserProfileUpdatedRef.current = onUserProfileUpdated
  }, [onUserProfileUpdated])

  // Cleanup pending preview ObjectURL on change/unmount
  useEffect(() => {
    return () => {
      if (pendingPreviewUrl) {
        window.URL.revokeObjectURL(pendingPreviewUrl)
      }
    }
  }, [pendingPreviewUrl])

  const syncFormFromProfile = useCallback((data: UserProfileResponse) => {
    setProfile(data)
    setFormState({
      fullName: data.fullName || '',
      email: data.email || '',
    })
  }, [])

  const fetchMyProfile = useCallback(async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const data = await userProfileApi.getMyProfile()
      syncFormFromProfile(data)
      onUserProfileUpdatedRef.current(data)
    } catch (err: unknown) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Unable to load your profile information. Please try again.'
      setLoadError(msg)
    } finally {
      setIsLoading(false)
    }
  }, [syncFormFromProfile])

  useEffect(() => {
    fetchMyProfile()
  }, [fetchMyProfile])

  // Profile Form Validation
  const validateProfileForm = (): boolean => {
    const errors: Record<string, string> = {}
    const trimmedName = formState.fullName.trim()
    const trimmedEmail = formState.email.trim()

    if (!trimmedName) {
      errors.fullName = 'Full name is required.'
    } else if (trimmedName.length > 255) {
      errors.fullName = 'Full name cannot exceed 255 characters.'
    }

    if (!trimmedEmail) {
      errors.email = 'Email address is required.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.'
    } else if (trimmedEmail.length > 255) {
      errors.email = 'Email address cannot exceed 255 characters.'
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const isFormDirty = Boolean(
    profile &&
      (formState.fullName.trim() !== (profile.fullName || '').trim() ||
        formState.email.trim().toLowerCase() !== (profile.email || '').trim().toLowerCase())
  )

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSavingProfile) return

    setSaveError(null)
    setSaveSuccess(null)

    if (!validateProfileForm()) {
      return
    }

    setIsSavingProfile(true)
    try {
      const payload: UpdateUserProfileRequest = {
        fullName: formState.fullName.trim(),
        email: formState.email.trim(),
      }
      const updated = await userProfileApi.updateMyProfile(payload)
      syncFormFromProfile(updated)
      onUserProfileUpdated(updated)
      setSaveSuccess(
        updated.accessToken
          ? 'Profile updated and your active session token was refreshed seamlessly.'
          : 'Your profile information has been saved.'
      )
      onToast('success', 'Profile Updated', 'Your personal account details have been saved.')
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.fieldErrors) {
          setFieldErrors(err.fieldErrors)
        }
        setSaveError(err.message)
        onToast('error', 'Update Failed', err.message)
      } else {
        const msg = 'Failed to update profile. Please try again.'
        setSaveError(msg)
        onToast('error', 'Update Failed', msg)
      }
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handleResetProfile = () => {
    if (!profile) return
    syncFormFromProfile(profile)
    setFieldErrors({})
    setSaveError(null)
    setSaveSuccess(null)
  }

  // Photo Selection & Validation
  const handleSelectPhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null)
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const lowerName = file.name.toLowerCase()
    const hasValidExt = ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
    const hasValidMime = ACCEPTED_MIME_TYPES.includes(file.type)

    if (!hasValidExt || !hasValidMime) {
      setPhotoError('Unsupported file format. Please choose a valid PNG, JPEG, or WebP image.')
      return
    }

    if (file.size > MAX_PHOTO_SIZE_BYTES) {
      setPhotoError(
        `File is too large (${formatFileSize(file.size)}). Maximum allowed photo size is 2 MB.`
      )
      return
    }

    if (pendingPreviewUrl) {
      window.URL.revokeObjectURL(pendingPreviewUrl)
    }
    const previewUrl = window.URL.createObjectURL(file)
    setSelectedPhotoFile(file)
    setPendingPreviewUrl(previewUrl)
  }

  const handleCancelPendingPhoto = () => {
    if (pendingPreviewUrl) {
      window.URL.revokeObjectURL(pendingPreviewUrl)
    }
    setPendingPreviewUrl(null)
    setSelectedPhotoFile(null)
    setPhotoError(null)
  }

  const handleUploadPhoto = async () => {
    if (!selectedPhotoFile || isUploadingPhoto) return

    setPhotoError(null)
    setIsUploadingPhoto(true)
    try {
      const resp = await userProfileApi.uploadPhoto(selectedPhotoFile)
      const updatedProfile = profile
        ? {
            ...profile,
            profilePhotoUrl: resp.profilePhotoUrl,
            hasProfilePhoto: resp.hasProfilePhoto,
          }
        : null
      if (updatedProfile) {
        setProfile(updatedProfile)
        onUserProfileUpdated(updatedProfile)
      }
      await onUserPhotoUpdated(resp.hasProfilePhoto)

      handleCancelPendingPhoto()
      onToast('success', 'Photo Updated', 'Your profile avatar is now updated across the app.')
    } catch (err: unknown) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Failed to upload profile photo. Please verify the image and try again.'
      setPhotoError(msg)
      onToast('error', 'Upload Failed', msg)
    } finally {
      setIsUploadingPhoto(false)
    }
  }

  const handleConfirmRemovePhoto = async () => {
    if (isRemovingPhoto) return

    setPhotoError(null)
    setIsRemovingPhoto(true)
    try {
      await userProfileApi.removePhoto()
      const updatedProfile = profile
        ? { ...profile, profilePhotoUrl: null, hasProfilePhoto: false }
        : null
      if (updatedProfile) {
        setProfile(updatedProfile)
        onUserProfileUpdated(updatedProfile)
      }
      await onUserPhotoUpdated(false)
      handleCancelPendingPhoto()
      setIsRemoveModalOpen(false)
      onToast('info', 'Photo Removed', 'Your avatar reverted to your name initials.')
    } catch (err: unknown) {
      const msg =
        err instanceof ApiError ? err.message : 'Failed to remove profile photo. Please try again.'
      setPhotoError(msg)
      onToast('error', 'Removal Failed', msg)
      setIsRemoveModalOpen(false)
    } finally {
      setIsRemovingPhoto(false)
    }
  }

  // Password Strength Indicators
  const pwdChecks = evaluatePasswordStrength(passwordForm.newPassword)

  const validatePasswordForm = (): boolean => {
    const errors: Record<string, string> = {}

    if (!passwordForm.currentPassword) {
      errors.currentPassword = 'Current password is required.'
    }

    const pwdError = validateStrongPassword(passwordForm.newPassword)
    if (pwdError) {
      errors.newPassword = pwdError
    } else if (passwordForm.newPassword === passwordForm.currentPassword) {
      errors.newPassword = 'New password must be different from your current password.'
    }

    if (!passwordForm.confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password.'
    } else if (passwordForm.confirmPassword !== passwordForm.newPassword) {
      errors.confirmPassword = 'New password and confirmation do not match.'
    }

    setPasswordErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isChangingPassword) return

    setPasswordSaveError(null)
    setPasswordSaveSuccess(null)

    if (!validatePasswordForm()) {
      return
    }

    setIsChangingPassword(true)
    try {
      await userProfileApi.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
        confirmPassword: passwordForm.confirmPassword,
      })

      // Clear sensitive password values from component state immediately
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setPasswordErrors({})
      setShowCurrentPassword(false)
      setShowNewPassword(false)
      setShowConfirmPassword(false)
      setPasswordSaveSuccess(
        'Password updated successfully. Use your new password the next time you sign in.'
      )
      onToast('success', 'Password Changed', 'Your account password has been updated securely.')
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.fieldErrors) {
          setPasswordErrors(err.fieldErrors)
        }
        setPasswordSaveError(err.message)
        onToast('error', 'Password Update Failed', err.message)
      } else {
        const msg = 'Failed to change password. Please try again.'
        setPasswordSaveError(msg)
        onToast('error', 'Password Update Failed', msg)
      }
    } finally {
      setIsChangingPassword(false)
    }
  }

  if (isLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div className="digexa-settings-card">
          <div className="digexa-settings-skeleton" style={{ height: '24px', width: '35%' }} />
          <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
            <div
              className="digexa-settings-skeleton"
              style={{ width: '112px', height: '112px', borderRadius: '50%' }}
            />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div
                className="digexa-settings-skeleton"
                style={{ height: '36px', width: '210px' }}
              />
              <div className="digexa-settings-skeleton" style={{ height: '16px', width: '75%' }} />
            </div>
          </div>
        </div>
        <div className="digexa-settings-card">
          <div className="digexa-settings-skeleton" style={{ height: '24px', width: '40%' }} />
          <div className="digexa-settings-form-grid">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="digexa-settings-skeleton"
                style={{ height: '42px', width: '100%' }}
              />
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="digexa-settings-card">
        <div className="digexa-settings-banner digexa-settings-banner--error">
          <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ flex: 1 }}>
            <strong>Failed to load your profile</strong>
            <div>{loadError}</div>
          </div>
          <button
            type="button"
            className="digexa-settings-btn digexa-settings-btn--secondary"
            onClick={fetchMyProfile}
          >
            <RotateCcw size={15} />
            <span>Retry</span>
          </button>
        </div>
      </div>
    )
  }

  const activeAvatarPreview = pendingPreviewUrl || userPhotoUrl
  const displayName = profile?.fullName || user?.fullName || 'POS User'
  const roleLabel = profile?.role || user?.role || 'OWNER'
  const isCashier = roleLabel.toUpperCase() === 'CASHIER'

  return (
    <>
      {/* Card 1: Profile Photo Management */}
      <div className="digexa-settings-card">
        <div className="digexa-settings-card__header">
          <div>
            <h2 className="digexa-settings-card__title">Profile Photo</h2>
            <p className="digexa-settings-card__desc">
              Displayed on your sidebar user card and top navigation bar avatar.
            </p>
          </div>
          <span
            className={`digexa-role-badge ${isCashier ? 'digexa-role-badge--cashier' : ''}`}
          >
            <ShieldCheck size={13} />
            <span>{roleLabel}</span>
          </span>
        </div>

        <div className="digexa-logo-manager">
          {/* Avatar Circle Preview */}
          <div className="digexa-profile-avatar-box">
            {activeAvatarPreview ? (
              <img src={activeAvatarPreview} alt={`${displayName} Avatar`} />
            ) : (
              <span className="digexa-profile-avatar-initials">{getInitials(displayName)}</span>
            )}
          </div>

          <div className="digexa-logo-controls">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
              onChange={handleSelectPhotoFile}
              style={{ display: 'none' }}
              aria-label="Choose profile photo image file"
            />

            <div className="digexa-logo-actions">
              <button
                type="button"
                className="digexa-settings-btn digexa-settings-btn--secondary"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingPhoto || isRemovingPhoto}
              >
                <Upload size={15} />
                <span>{profile?.hasProfilePhoto ? 'Replace Photo' : 'Upload Photo'}</span>
              </button>

              {profile?.hasProfilePhoto && (
                <button
                  type="button"
                  className="digexa-settings-btn digexa-settings-btn--danger-outline"
                  onClick={() => setIsRemoveModalOpen(true)}
                  disabled={isUploadingPhoto || isRemovingPhoto}
                >
                  <Trash2 size={15} />
                  <span>Remove Photo</span>
                </button>
              )}
            </div>

            <p className="digexa-logo-hint">
              Accepted formats: <strong>PNG, JPEG, WebP</strong>. Maximum file size:{' '}
              <strong>2 MB</strong>. Square portraits look best.
            </p>

            {selectedPhotoFile && (
              <div className="digexa-logo-pending-card">
                <div className="digexa-logo-pending-info">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <ImageIcon size={15} />
                    <strong>Ready to upload: {selectedPhotoFile.name}</strong>
                  </div>
                  <span>Size: {formatFileSize(selectedPhotoFile.size)} (Preview shown)</span>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="digexa-settings-btn digexa-settings-btn--secondary"
                    onClick={handleCancelPendingPhoto}
                    disabled={isUploadingPhoto}
                  >
                    <X size={14} />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="button"
                    className="digexa-settings-btn digexa-settings-btn--primary"
                    onClick={handleUploadPhoto}
                    disabled={isUploadingPhoto}
                  >
                    {isUploadingPhoto ? (
                      <>
                        <Loader2 size={14} className="digexa-spin" />
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={14} />
                        <span>Save Photo</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {photoError && (
              <div className="digexa-settings-banner digexa-settings-banner--error">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{photoError}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Card 2: Personal Profile Information */}
      <form className="digexa-settings-card" onSubmit={handleSaveProfile} noValidate>
        <div className="digexa-settings-card__header">
          <div>
            <h2 className="digexa-settings-card__title">Personal Information</h2>
            <p className="digexa-settings-card__desc">
              Update your display name and login email address. Role and shop assignment are
              managed by your workspace.
            </p>
          </div>
        </div>

        {saveSuccess && (
          <div className="digexa-settings-banner digexa-settings-banner--success">
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>{saveSuccess}</span>
          </div>
        )}

        {saveError && (
          <div className="digexa-settings-banner digexa-settings-banner--error">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>{saveError}</span>
          </div>
        )}

        <div className="digexa-settings-form-grid">
          {/* Full Name */}
          <div className="digexa-settings-field">
            <label htmlFor="my-full-name" className="digexa-settings-label">
              Full Name <span className="digexa-settings-required">*</span>
            </label>
            <input
              id="my-full-name"
              type="text"
              className={`digexa-settings-input ${
                fieldErrors.fullName ? 'digexa-settings-input--error' : ''
              }`}
              value={formState.fullName}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, fullName: e.target.value }))
                if (fieldErrors.fullName) {
                  setFieldErrors((prev) => ({ ...prev, fullName: '' }))
                }
                setSaveSuccess(null)
              }}
              placeholder="Enter your full name"
              maxLength={255}
              disabled={isSavingProfile}
              required
            />
            {fieldErrors.fullName && (
              <span className="digexa-settings-field-error">{fieldErrors.fullName}</span>
            )}
          </div>

          {/* Email Address */}
          <div className="digexa-settings-field">
            <label htmlFor="my-email" className="digexa-settings-label">
              Email Address <span className="digexa-settings-required">*</span>
            </label>
            <input
              id="my-email"
              type="email"
              className={`digexa-settings-input ${
                fieldErrors.email ? 'digexa-settings-input--error' : ''
              }`}
              value={formState.email}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, email: e.target.value }))
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: '' }))
                }
                setSaveSuccess(null)
              }}
              placeholder="you@example.com"
              maxLength={255}
              disabled={isSavingProfile}
              required
            />
            {fieldErrors.email && (
              <span className="digexa-settings-field-error">{fieldErrors.email}</span>
            )}
          </div>

          {/* Account Role (Read-Only) */}
          <div className="digexa-settings-field">
            <label htmlFor="my-role" className="digexa-settings-label">
              <UserIcon size={14} />
              <span>Account Role</span>
            </label>
            <input
              id="my-role"
              type="text"
              className="digexa-settings-input"
              value={roleLabel}
              disabled
              readOnly
            />
          </div>

          {/* Account Created Date (Read-Only) */}
          <div className="digexa-settings-field">
            <label htmlFor="my-created-at" className="digexa-settings-label">
              <Calendar size={14} />
              <span>Member Since</span>
            </label>
            <input
              id="my-created-at"
              type="text"
              className="digexa-settings-input"
              value={formatCreatedDate(profile?.createdAt)}
              disabled
              readOnly
            />
          </div>
        </div>

        <div className="digexa-settings-form-footer">
          <button
            type="button"
            className="digexa-settings-btn digexa-settings-btn--secondary"
            onClick={handleResetProfile}
            disabled={!isFormDirty || isSavingProfile}
          >
            <RotateCcw size={15} />
            <span>Discard Changes</span>
          </button>

          <button
            type="submit"
            className="digexa-settings-btn digexa-settings-btn--primary"
            disabled={isSavingProfile || !isFormDirty}
          >
            {isSavingProfile ? (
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

      {/* Card 3: Change Password */}
      <form className="digexa-settings-card" onSubmit={handleChangePassword} noValidate>
        <div className="digexa-settings-card__header">
          <div>
            <h2 className="digexa-settings-card__title">
              <KeyRound
                size={18}
                style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: '6px' }}
              />
              Change Password
            </h2>
            <p className="digexa-settings-card__desc">
              Protect your POS account with a strong password containing uppercase, lowercase, and
              numeric characters.
            </p>
          </div>
        </div>

        {passwordSaveSuccess && (
          <div className="digexa-settings-banner digexa-settings-banner--success">
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>{passwordSaveSuccess}</span>
          </div>
        )}

        {passwordSaveError && (
          <div className="digexa-settings-banner digexa-settings-banner--error">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>{passwordSaveError}</span>
          </div>
        )}

        <div className="digexa-settings-form-grid">
          {/* Current Password */}
          <div className="digexa-settings-field digexa-settings-field--full">
            <label htmlFor="current-password" className="digexa-settings-label">
              Current Password <span className="digexa-settings-required">*</span>
            </label>
            <div className="digexa-password-input-wrap">
              <input
                id="current-password"
                type={showCurrentPassword ? 'text' : 'password'}
                className={`digexa-settings-input ${
                  passwordErrors.currentPassword ? 'digexa-settings-input--error' : ''
                }`}
                value={passwordForm.currentPassword}
                onChange={(e) => {
                  setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))
                  if (passwordErrors.currentPassword) {
                    setPasswordErrors((prev) => ({ ...prev, currentPassword: '' }))
                  }
                  setPasswordSaveSuccess(null)
                }}
                placeholder="Enter your current password"
                autoComplete="current-password"
                disabled={isChangingPassword}
                required
              />
              <button
                type="button"
                className="digexa-password-toggle-btn"
                onClick={() => setShowCurrentPassword((prev) => !prev)}
                aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
              >
                {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {passwordErrors.currentPassword && (
              <span className="digexa-settings-field-error">
                {passwordErrors.currentPassword}
              </span>
            )}
          </div>

          {/* New Password */}
          <div className="digexa-settings-field">
            <label htmlFor="new-password" className="digexa-settings-label">
              New Password <span className="digexa-settings-required">*</span>
            </label>
            <div className="digexa-password-input-wrap">
              <input
                id="new-password"
                type={showNewPassword ? 'text' : 'password'}
                className={`digexa-settings-input ${
                  passwordErrors.newPassword ? 'digexa-settings-input--error' : ''
                }`}
                value={passwordForm.newPassword}
                onChange={(e) => {
                  setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))
                  if (passwordErrors.newPassword) {
                    setPasswordErrors((prev) => ({ ...prev, newPassword: '' }))
                  }
                  setPasswordSaveSuccess(null)
                }}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                maxLength={128}
                disabled={isChangingPassword}
                required
              />
              <button
                type="button"
                className="digexa-password-toggle-btn"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
              >
                {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {passwordErrors.newPassword && (
              <span className="digexa-settings-field-error">{passwordErrors.newPassword}</span>
            )}
          </div>

          {/* Confirm New Password */}
          <div className="digexa-settings-field">
            <label htmlFor="confirm-password" className="digexa-settings-label">
              Confirm New Password <span className="digexa-settings-required">*</span>
            </label>
            <div className="digexa-password-input-wrap">
              <input
                id="confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                className={`digexa-settings-input ${
                  passwordErrors.confirmPassword ? 'digexa-settings-input--error' : ''
                }`}
                value={passwordForm.confirmPassword}
                onChange={(e) => {
                  setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))
                  if (passwordErrors.confirmPassword) {
                    setPasswordErrors((prev) => ({ ...prev, confirmPassword: '' }))
                  }
                  setPasswordSaveSuccess(null)
                }}
                placeholder="Re-enter your new password"
                autoComplete="new-password"
                maxLength={128}
                disabled={isChangingPassword}
                required
              />
              <button
                type="button"
                className="digexa-password-toggle-btn"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
              >
                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {passwordErrors.confirmPassword && (
              <span className="digexa-settings-field-error">
                {passwordErrors.confirmPassword}
              </span>
            )}
          </div>

          {/* Password Strength Checklist */}
          <div className="digexa-settings-field digexa-settings-field--full">
            <div className="digexa-password-rules" aria-live="polite">
              <span
                className={`digexa-password-rule ${
                  pwdChecks.minLength ? 'digexa-password-rule--met' : ''
                }`}
              >
                <CheckCircle2 size={14} /> 8+ characters
              </span>
              <span
                className={`digexa-password-rule ${
                  pwdChecks.hasUpper ? 'digexa-password-rule--met' : ''
                }`}
              >
                <CheckCircle2 size={14} /> Uppercase letter
              </span>
              <span
                className={`digexa-password-rule ${
                  pwdChecks.hasLower ? 'digexa-password-rule--met' : ''
                }`}
              >
                <CheckCircle2 size={14} /> Lowercase letter
              </span>
              <span
                className={`digexa-password-rule ${
                  pwdChecks.hasDigit ? 'digexa-password-rule--met' : ''
                }`}
              >
                <CheckCircle2 size={14} /> Number (0–9)
              </span>
            </div>
          </div>
        </div>

        <div className="digexa-settings-form-footer">
          <button
            type="submit"
            className="digexa-settings-btn digexa-settings-btn--primary"
            disabled={isChangingPassword}
          >
            {isChangingPassword ? (
              <>
                <Loader2 size={15} className="digexa-spin" />
                <span>Updating Password...</span>
              </>
            ) : (
              <>
                <KeyRound size={15} />
                <span>Update Password</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Remove Photo Confirmation Modal */}
      {isRemoveModalOpen && (
        <div
          className="digexa-confirm-backdrop"
          onClick={() => !isRemovingPhoto && setIsRemoveModalOpen(false)}
        >
          <div
            className="digexa-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-photo-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="digexa-confirm-modal__body">
              <div className="digexa-confirm-modal__header">
                <div className="digexa-confirm-modal__icon">
                  <Trash2 size={20} />
                </div>
                <h3 id="remove-photo-title" className="digexa-confirm-modal__title">
                  Remove Profile Photo?
                </h3>
              </div>
              <p className="digexa-confirm-modal__text">
                Are you sure you want to remove your profile photo? Your sidebar and navbar avatar
                will display your name initials instead.
              </p>
            </div>
            <div className="digexa-confirm-modal__footer">
              <button
                type="button"
                className="digexa-settings-btn digexa-settings-btn--secondary"
                onClick={() => setIsRemoveModalOpen(false)}
                disabled={isRemovingPhoto}
              >
                Cancel
              </button>
              <button
                type="button"
                className="digexa-settings-btn digexa-settings-btn--danger"
                onClick={handleConfirmRemovePhoto}
                disabled={isRemovingPhoto}
              >
                {isRemovingPhoto ? (
                  <>
                    <Loader2 size={15} className="digexa-spin" />
                    <span>Removing...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={15} />
                    <span>Yes, Remove Photo</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

