import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  Settings as SettingsIcon,
  Store,
  User as UserIcon,
  Receipt,
  SlidersHorizontal,
  Users,
  Upload,
  Trash2,
  Save,
  Lock,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Loader2,
  RotateCcw,
  Sparkles,
  Image as ImageIcon,
  X,
  Crown,
} from 'lucide-react'
import type {
  AuthUser,
  ShopProfileResponse,
  UpdateShopProfileRequest,
  UserProfileResponse,
} from '../../api/types'
import { shopApi, ApiError } from '../../api/client'
import { ToastContainer, type ToastMessage } from '../common/Toast'
import { MyProfileSection } from './MyProfileSection'
import { StaffManagementSection } from './StaffManagementSection'
import '../../styles/settings.css'

export type SettingsSectionKey =
  | 'shop_profile'
  | 'my_profile'
  | 'receipt_settings'
  | 'tax_pos'
  | 'staff'

interface SettingsManagementProps {
  user: AuthUser | null
  shopProfile: ShopProfileResponse | null
  shopLogoUrl: string | null
  userProfile: UserProfileResponse | null
  userPhotoUrl: string | null
  onShopProfileUpdated: (profile: ShopProfileResponse) => void
  onShopLogoUpdated: (logoUrl: string | null) => Promise<void>
  onUserProfileUpdated: (profile: UserProfileResponse) => void
  onUserPhotoUpdated: (hasPhoto: boolean) => Promise<void>
}

const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024 // 2 MB
const ACCEPTED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const ACCEPTED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp']

const COMING_SOON_DETAILS: Record<
  Exclude<SettingsSectionKey, 'shop_profile' | 'my_profile' | 'staff'>,
  { title: string; description: string; icon: React.ReactNode }
> = {
  receipt_settings: {
    title: 'Receipt Customization',
    description:
      'Configure printed thermal receipt headers, custom footer greetings, QR verification links, and logo visibility.',
    icon: <Receipt size={28} />,
  },
  tax_pos: {
    title: 'Tax & POS Preferences',
    description:
      'Set default VAT/tax rates, currency display formatting, rounding rules, and quick-checkout terminal shortcuts.',
    icon: <SlidersHorizontal size={28} />,
  },
}

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export const SettingsManagement: React.FC<SettingsManagementProps> = ({
  user,
  shopProfile: initialParentProfile,
  shopLogoUrl,
  userProfile,
  userPhotoUrl,
  onShopProfileUpdated,
  onShopLogoUpdated,
  onUserProfileUpdated,
  onUserPhotoUpdated,
}) => {
  const isOwner = user?.role?.toUpperCase() === 'OWNER'

  const [activeSection, setActiveSection] = useState<SettingsSectionKey>('shop_profile')

  // Profile Data & Form State
  const [profile, setProfile] = useState<ShopProfileResponse | null>(initialParentProfile)
  const [formState, setFormState] = useState<UpdateShopProfileRequest>({
    name: initialParentProfile?.name || '',
    email: initialParentProfile?.email || '',
    phone: initialParentProfile?.phone || '',
    address: initialParentProfile?.address || '',
  })
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  // Loading & Mutation States
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null)

  // Logo Upload / Preview / Remove State
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [selectedLogoFile, setSelectedLogoFile] = useState<File | null>(null)
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null)
  const [logoError, setLogoError] = useState<string | null>(null)
  const [isUploadingLogo, setIsUploadingLogo] = useState<boolean>(false)
  const [isRemovingLogo, setIsRemovingLogo] = useState<boolean>(false)
  const [isRemoveModalOpen, setIsRemoveModalOpen] = useState<boolean>(false)

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const addToast = useCallback(
    (type: ToastMessage['type'], title: string, message?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setToasts((prev) => [...prev, { id, type, title, message }])
    },
    []
  )

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  // Cleanup local preview ObjectURL on change/unmount
  useEffect(() => {
    return () => {
      if (pendingPreviewUrl) {
        window.URL.revokeObjectURL(pendingPreviewUrl)
      }
    }
  }, [pendingPreviewUrl])

  // Keep latest callback ref so parent inline handlers never retrigger initial fetch
  const onShopProfileUpdatedRef = useRef(onShopProfileUpdated)
  useEffect(() => {
    onShopProfileUpdatedRef.current = onShopProfileUpdated
  }, [onShopProfileUpdated])

  // Sync form helper
  const syncFormFromProfile = useCallback((data: ShopProfileResponse) => {
    setProfile(data)
    setFormState({
      name: data.name || '',
      email: data.email || '',
      phone: data.phone || '',
      address: data.address || '',
    })
  }, [])

  // Fetch Shop Profile from Backend
  const fetchShopProfile = useCallback(async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const data = await shopApi.getProfile()
      syncFormFromProfile(data)
      onShopProfileUpdatedRef.current(data)
    } catch (err: unknown) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Unable to load shop profile settings. Please try again.'
      setLoadError(msg)
    } finally {
      setIsLoading(false)
    }
  }, [syncFormFromProfile])

  useEffect(() => {
    fetchShopProfile()
  }, [fetchShopProfile])

  // Client-side validation for profile form
  const validateProfileForm = (): boolean => {
    const errors: Record<string, string> = {}
    const trimmedName = formState.name.trim()
    const trimmedEmail = formState.email.trim()

    if (!trimmedName) {
      errors.name = 'Shop name is required.'
    } else if (trimmedName.length > 255) {
      errors.name = 'Shop name cannot exceed 255 characters.'
    }

    if (!trimmedEmail) {
      errors.email = 'Shop email is required.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.'
    } else if (trimmedEmail.length > 255) {
      errors.email = 'Shop email cannot exceed 255 characters.'
    }

    if (formState.phone && formState.phone.trim().length > 50) {
      errors.phone = 'Phone number cannot exceed 50 characters.'
    }

    if (formState.address && formState.address.trim().length > 1000) {
      errors.address = 'Business address cannot exceed 1000 characters.'
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const isFormDirty = Boolean(
    profile &&
      (formState.name.trim() !== (profile.name || '').trim() ||
        formState.email.trim().toLowerCase() !== (profile.email || '').trim().toLowerCase() ||
        (formState.phone || '').trim() !== (profile.phone || '').trim() ||
        (formState.address || '').trim() !== (profile.address || '').trim())
  )

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isOwner) return

    setSaveError(null)
    setSaveSuccess(null)

    if (!validateProfileForm()) {
      return
    }

    setIsSavingProfile(true)
    try {
      const payload: UpdateShopProfileRequest = {
        name: formState.name.trim(),
        email: formState.email.trim(),
        phone: formState.phone?.trim() || '',
        address: formState.address?.trim() || '',
      }
      const updated = await shopApi.updateProfile(payload)
      syncFormFromProfile(updated)
      onShopProfileUpdated(updated)
      setSaveSuccess('Shop profile details saved successfully.')
      addToast('success', 'Profile Saved', 'Shop profile details updated across your workspace.')
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.fieldErrors) {
          setFieldErrors(err.fieldErrors)
        }
        setSaveError(err.message)
        addToast('error', 'Save Failed', err.message)
      } else {
        const msg = 'Failed to save shop profile. Please try again.'
        setSaveError(msg)
        addToast('error', 'Save Failed', msg)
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

  // Logo File Selection & Validation
  const handleSelectLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLogoError(null)
    const file = e.target.files?.[0]
    // Reset input value so re-selecting the same file still fires onChange
    e.target.value = ''
    if (!file) return

    const lowerName = file.name.toLowerCase()
    const hasValidExt = ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
    const hasValidMime = ACCEPTED_MIME_TYPES.includes(file.type)

    if (!hasValidExt || !hasValidMime) {
      setLogoError('Unsupported file format. Please choose a valid PNG, JPEG, or WebP image.')
      return
    }

    if (file.size > MAX_LOGO_SIZE_BYTES) {
      setLogoError(
        `File is too large (${formatFileSize(file.size)}). Maximum allowed logo size is 2 MB.`
      )
      return
    }

    if (pendingPreviewUrl) {
      window.URL.revokeObjectURL(pendingPreviewUrl)
    }
    const previewUrl = window.URL.createObjectURL(file)
    setSelectedLogoFile(file)
    setPendingPreviewUrl(previewUrl)
  }

  const handleCancelPendingLogo = () => {
    if (pendingPreviewUrl) {
      window.URL.revokeObjectURL(pendingPreviewUrl)
    }
    setPendingPreviewUrl(null)
    setSelectedLogoFile(null)
    setLogoError(null)
  }

  const handleUploadLogo = async () => {
    if (!isOwner || !selectedLogoFile) return

    setLogoError(null)
    setIsUploadingLogo(true)
    try {
      const resp = await shopApi.uploadLogo(selectedLogoFile)
      // Update local profile state and trigger immediate authenticated blob reload in App shell
      setProfile((prev) => (prev ? { ...prev, logoUrl: resp.logoUrl } : prev))
      if (profile) {
        onShopProfileUpdated({ ...profile, logoUrl: resp.logoUrl })
      }
      await onShopLogoUpdated(resp.logoUrl)

      handleCancelPendingLogo()
      addToast('success', 'Logo Updated', 'Your shop logo is now live in the sidebar and navbar.')
    } catch (err: unknown) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Failed to upload shop logo. Please verify the image and try again.'
      setLogoError(msg)
      addToast('error', 'Upload Failed', msg)
    } finally {
      setIsUploadingLogo(false)
    }
  }

  const handleConfirmRemoveLogo = async () => {
    if (!isOwner) return

    setLogoError(null)
    setIsRemovingLogo(true)
    try {
      await shopApi.removeLogo()
      setProfile((prev) => (prev ? { ...prev, logoUrl: null } : prev))
      if (profile) {
        onShopProfileUpdated({ ...profile, logoUrl: null })
      }
      await onShopLogoUpdated(null)
      handleCancelPendingLogo()
      setIsRemoveModalOpen(false)
      addToast('info', 'Logo Removed', 'Your shop branding reverted to the default store icon.')
    } catch (err: unknown) {
      const msg =
        err instanceof ApiError ? err.message : 'Failed to remove shop logo. Please try again.'
      setLogoError(msg)
      addToast('error', 'Removal Failed', msg)
      setIsRemoveModalOpen(false)
    } finally {
      setIsRemovingLogo(false)
    }
  }

  const activePreviewImage = pendingPreviewUrl || shopLogoUrl

  const navSections: Array<{
    key: SettingsSectionKey
    label: string
    icon: React.ReactNode
    comingSoon?: boolean
  }> = [
    { key: 'shop_profile', label: 'Shop Profile', icon: <Store size={17} /> },
    { key: 'my_profile', label: 'My Profile', icon: <UserIcon size={17} /> },
    ...(isOwner
      ? [{ key: 'staff' as SettingsSectionKey, label: 'Staff Management', icon: <Users size={17} /> }]
      : []),
    {
      key: 'receipt_settings',
      label: 'Receipt Settings',
      icon: <Receipt size={17} />,
      comingSoon: true,
    },
    {
      key: 'tax_pos',
      label: 'Tax & POS Preferences',
      icon: <SlidersHorizontal size={17} />,
      comingSoon: true,
    },
  ]

  return (
    <div className="digexa-settings-page">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Page Header */}
      <header className="digexa-settings-header">
        <div className="digexa-settings-header__left">
          <div className="digexa-settings-header__pill">
            <SettingsIcon size={14} />
            <span>Workspace Configuration</span>
          </div>
          <h1 className="digexa-settings-header__title">Shop & System Settings</h1>
          <p className="digexa-settings-header__subtitle">
            Manage your store identity, contact details, branding logo, and workspace preferences.
          </p>
        </div>

        <div className="digexa-settings-header__meta">
          {profile?.plan && (
            <span className="digexa-plan-pill">
              <Crown size={14} />
              <span>{profile.plan} Plan</span>
            </span>
          )}
        </div>
      </header>

      {/* Main Two-Column Settings Layout */}
      <div className="digexa-settings-layout">
        {/* Left Navigation Sections */}
        <aside className="digexa-settings-nav" aria-label="Settings sections">
          <div className="digexa-settings-nav__section-label">Settings Menu</div>
          {navSections.map((sec) => {
            const isActive = activeSection === sec.key
            return (
              <button
                key={sec.key}
                type="button"
                className={`digexa-settings-nav__btn ${
                  isActive ? 'digexa-settings-nav__btn--active' : ''
                }`}
                onClick={() => setActiveSection(sec.key)}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="digexa-settings-nav__btn-left">
                  {sec.icon}
                  <span>{sec.label}</span>
                </span>
                {sec.comingSoon && <span className="digexa-settings-soon-badge">Soon</span>}
              </button>
            )
          })}
        </aside>

        {/* Right Detail Panel */}
        <section className="digexa-settings-content">
          {activeSection === 'my_profile' ? (
            <MyProfileSection
              user={user}
              userProfile={userProfile}
              userPhotoUrl={userPhotoUrl}
              onUserProfileUpdated={onUserProfileUpdated}
              onUserPhotoUpdated={onUserPhotoUpdated}
              onToast={addToast}
            />
          ) : activeSection === 'staff' ? (
            <StaffManagementSection user={user} onToast={addToast} />
          ) : activeSection !== 'shop_profile' ? (
            <div className="digexa-coming-soon-card">
              <div className="digexa-coming-soon-icon">
                {COMING_SOON_DETAILS[activeSection].icon}
              </div>
              <span className="digexa-settings-soon-badge">
                <Sparkles size={11} style={{ display: 'inline', marginRight: '4px' }} />
                Coming Soon
              </span>
              <h2 className="digexa-coming-soon-title">
                {COMING_SOON_DETAILS[activeSection].title}
              </h2>
              <p className="digexa-coming-soon-desc">
                {COMING_SOON_DETAILS[activeSection].description}
              </p>
              <button
                type="button"
                className="digexa-settings-btn digexa-settings-btn--secondary"
                style={{ marginTop: '0.5rem' }}
                onClick={() => setActiveSection('shop_profile')}
              >
                Back to Shop Profile
              </button>
            </div>
          ) : isLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div className="digexa-settings-card">
                <div className="digexa-settings-skeleton" style={{ height: '24px', width: '35%' }} />
                <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
                  <div
                    className="digexa-settings-skeleton"
                    style={{ width: '112px', height: '112px' }}
                  />
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    <div
                      className="digexa-settings-skeleton"
                      style={{ height: '36px', width: '210px' }}
                    />
                    <div
                      className="digexa-settings-skeleton"
                      style={{ height: '16px', width: '75%' }}
                    />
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
          ) : loadError ? (
            <div className="digexa-settings-card">
              <div className="digexa-settings-banner digexa-settings-banner--error">
                <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ flex: 1 }}>
                  <strong>Failed to load shop profile</strong>
                  <div>{loadError}</div>
                </div>
                <button
                  type="button"
                  className="digexa-settings-btn digexa-settings-btn--secondary"
                  onClick={fetchShopProfile}
                >
                  <RotateCcw size={15} />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Role Notice for Non-Owner (e.g., CASHIER) */}
              {!isOwner && (
                <div className="digexa-settings-banner digexa-settings-banner--warning">
                  <Lock size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>View-only access:</strong> You are signed in with the{' '}
                    <strong>{user?.role || 'CASHIER'}</strong> role. Only the Shop{' '}
                    <strong>OWNER</strong> can update shop profile details or change the shop logo.
                  </div>
                </div>
              )}

              {/* Card 1: Shop Logo Management */}
              <div className="digexa-settings-card">
                <div className="digexa-settings-card__header">
                  <div>
                    <h2 className="digexa-settings-card__title">Shop Branding & Logo</h2>
                    <p className="digexa-settings-card__desc">
                      Displayed in your workspace sidebar and top navigation badge.
                    </p>
                  </div>
                  {!isOwner && (
                    <span className="digexa-settings-soon-badge">
                      <Lock size={10} style={{ display: 'inline', marginRight: '4px' }} />
                      Owner Only
                    </span>
                  )}
                </div>

                <div className="digexa-logo-manager">
                  {/* Preview Square */}
                  <div
                    className={`digexa-logo-preview-box ${
                      activePreviewImage ? 'digexa-logo-preview-box--has-image' : ''
                    }`}
                  >
                    {activePreviewImage ? (
                      <img
                        src={activePreviewImage}
                        alt={profile?.name ? `${profile.name} Logo` : 'Shop Logo Preview'}
                      />
                    ) : (
                      <div className="digexa-logo-preview-empty">
                        <Store size={30} color="#10b981" />
                        <span>No Logo</span>
                      </div>
                    )}
                  </div>

                  {/* Controls */}
                  <div className="digexa-logo-controls">
                    {isOwner && (
                      <>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                          onChange={handleSelectLogoFile}
                          style={{ display: 'none' }}
                          aria-label="Choose shop logo image file"
                        />

                        <div className="digexa-logo-actions">
                          <button
                            type="button"
                            className="digexa-settings-btn digexa-settings-btn--secondary"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isUploadingLogo || isRemovingLogo}
                          >
                            <Upload size={15} />
                            <span>{profile?.logoUrl ? 'Replace Logo' : 'Upload Logo'}</span>
                          </button>

                          {profile?.logoUrl && (
                            <button
                              type="button"
                              className="digexa-settings-btn digexa-settings-btn--danger-outline"
                              onClick={() => setIsRemoveModalOpen(true)}
                              disabled={isUploadingLogo || isRemovingLogo}
                            >
                              <Trash2 size={15} />
                              <span>Remove Logo</span>
                            </button>
                          )}
                        </div>
                      </>
                    )}

                    <p className="digexa-logo-hint">
                      Accepted formats: <strong>PNG, JPEG, WebP</strong>. Maximum file size:{' '}
                      <strong>2 MB</strong>. Square logos (at least 256×256 px) look sharpest.
                    </p>

                    {/* Pending File Preview Confirmation Bar */}
                    {isOwner && selectedLogoFile && (
                      <div className="digexa-logo-pending-card">
                        <div className="digexa-logo-pending-info">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <ImageIcon size={15} />
                            <strong>Ready to upload: {selectedLogoFile.name}</strong>
                          </div>
                          <span>Size: {formatFileSize(selectedLogoFile.size)} (Preview shown)</span>
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="digexa-settings-btn digexa-settings-btn--secondary"
                            onClick={handleCancelPendingLogo}
                            disabled={isUploadingLogo}
                          >
                            <X size={14} />
                            <span>Cancel</span>
                          </button>
                          <button
                            type="button"
                            className="digexa-settings-btn digexa-settings-btn--primary"
                            onClick={handleUploadLogo}
                            disabled={isUploadingLogo}
                          >
                            {isUploadingLogo ? (
                              <>
                                <Loader2 size={14} className="digexa-spin" />
                                <span>Uploading...</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 size={14} />
                                <span>Save Logo</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Logo Validation / Upload Error */}
                    {logoError && (
                      <div className="digexa-settings-banner digexa-settings-banner--error">
                        <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                        <span>{logoError}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Card 2: Shop Profile Form */}
              <form className="digexa-settings-card" onSubmit={handleSaveProfile} noValidate>
                <div className="digexa-settings-card__header">
                  <div>
                    <h2 className="digexa-settings-card__title">Shop Profile Details</h2>
                    <p className="digexa-settings-card__desc">
                      Your store&apos;s official contact information and registered business address.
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
                  {/* Shop Name */}
                  <div className="digexa-settings-field">
                    <label htmlFor="shop-name" className="digexa-settings-label">
                      Shop Name <span className="digexa-settings-required">*</span>
                    </label>
                    <input
                      id="shop-name"
                      type="text"
                      className={`digexa-settings-input ${
                        fieldErrors.name ? 'digexa-settings-input--error' : ''
                      }`}
                      value={formState.name}
                      onChange={(e) => {
                        setFormState((prev) => ({ ...prev, name: e.target.value }))
                        if (fieldErrors.name) {
                          setFieldErrors((prev) => ({ ...prev, name: '' }))
                        }
                        setSaveSuccess(null)
                      }}
                      placeholder="e.g., DIGEXA SuperMart"
                      maxLength={255}
                      disabled={!isOwner || isSavingProfile}
                      required
                    />
                    {fieldErrors.name && (
                      <span className="digexa-settings-field-error">{fieldErrors.name}</span>
                    )}
                  </div>

                  {/* Shop Email */}
                  <div className="digexa-settings-field">
                    <label htmlFor="shop-email" className="digexa-settings-label">
                      Shop Email <span className="digexa-settings-required">*</span>
                    </label>
                    <input
                      id="shop-email"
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
                      placeholder="e.g., store@example.com"
                      maxLength={255}
                      disabled={!isOwner || isSavingProfile}
                      required
                    />
                    {fieldErrors.email && (
                      <span className="digexa-settings-field-error">{fieldErrors.email}</span>
                    )}
                  </div>

                  {/* Phone Number */}
                  <div className="digexa-settings-field digexa-settings-field--full">
                    <label htmlFor="shop-phone" className="digexa-settings-label">
                      Phone Number
                    </label>
                    <input
                      id="shop-phone"
                      type="tel"
                      className={`digexa-settings-input ${
                        fieldErrors.phone ? 'digexa-settings-input--error' : ''
                      }`}
                      value={formState.phone || ''}
                      onChange={(e) => {
                        setFormState((prev) => ({ ...prev, phone: e.target.value }))
                        if (fieldErrors.phone) {
                          setFieldErrors((prev) => ({ ...prev, phone: '' }))
                        }
                        setSaveSuccess(null)
                      }}
                      placeholder="e.g., +94 11 234 5678"
                      maxLength={50}
                      disabled={!isOwner || isSavingProfile}
                    />
                    {fieldErrors.phone && (
                      <span className="digexa-settings-field-error">{fieldErrors.phone}</span>
                    )}
                  </div>

                  {/* Business Address */}
                  <div className="digexa-settings-field digexa-settings-field--full">
                    <label htmlFor="shop-address" className="digexa-settings-label">
                      Business Address
                    </label>
                    <textarea
                      id="shop-address"
                      className={`digexa-settings-textarea ${
                        fieldErrors.address ? 'digexa-settings-input--error' : ''
                      }`}
                      value={formState.address || ''}
                      onChange={(e) => {
                        setFormState((prev) => ({ ...prev, address: e.target.value }))
                        if (fieldErrors.address) {
                          setFieldErrors((prev) => ({ ...prev, address: '' }))
                        }
                        setSaveSuccess(null)
                      }}
                      placeholder="Street address, city, postal code..."
                      maxLength={1000}
                      disabled={!isOwner || isSavingProfile}
                    />
                    {fieldErrors.address && (
                      <span className="digexa-settings-field-error">{fieldErrors.address}</span>
                    )}
                  </div>
                </div>

                {isOwner && (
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
                )}
              </form>
            </>
          )}
        </section>
      </div>

      {/* Remove Logo Confirmation Modal */}
      {isRemoveModalOpen && (
        <div
          className="digexa-confirm-backdrop"
          onClick={() => !isRemovingLogo && setIsRemoveModalOpen(false)}
        >
          <div
            className="digexa-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-logo-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="digexa-confirm-modal__body">
              <div className="digexa-confirm-modal__header">
                <div className="digexa-confirm-modal__icon">
                  <Trash2 size={20} />
                </div>
                <h3 id="remove-logo-title" className="digexa-confirm-modal__title">
                  Remove Shop Logo?
                </h3>
              </div>
              <p className="digexa-confirm-modal__text">
                Are you sure you want to delete your uploaded shop logo? Your workspace sidebar and
                top navigation bar will revert to the default store icon.
              </p>
            </div>
            <div className="digexa-confirm-modal__footer">
              <button
                type="button"
                className="digexa-settings-btn digexa-settings-btn--secondary"
                onClick={() => setIsRemoveModalOpen(false)}
                disabled={isRemovingLogo}
              >
                Cancel
              </button>
              <button
                type="button"
                className="digexa-settings-btn digexa-settings-btn--danger"
                onClick={handleConfirmRemoveLogo}
                disabled={isRemovingLogo}
              >
                {isRemovingLogo ? (
                  <>
                    <Loader2 size={15} className="digexa-spin" />
                    <span>Removing...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={15} />
                    <span>Yes, Remove Logo</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
