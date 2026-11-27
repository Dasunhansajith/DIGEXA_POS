import React, { useState, useEffect, useRef, useCallback } from 'react'
import { LoginForm } from './components/auth/LoginForm'
import { RegisterForm } from './components/auth/RegisterForm'
import { ForcePasswordChangeScreen } from './components/auth/ForcePasswordChangeScreen'
import { POSFeatureShowcase } from './components/auth/POSFeatureShowcase'
import { Dashboard } from './components/dashboard/Dashboard'
import { ProductManagement } from './components/products/ProductManagement'
import { POSTerminal } from './components/pos/POSTerminal'
import { InventoryManagement } from './components/inventory/InventoryManagement'
import { SalesManagement } from './components/sales/SalesManagement'
import { CustomerManagement } from './components/customers/CustomerManagement'
import { ReportsManagement } from './components/reports/ReportsManagement'
import { SettingsManagement } from './components/settings/SettingsManagement'
import { AppLayout } from './components/layout/AppLayout'
import type { NavItemKey } from './components/layout/Sidebar'
import {
  authApi,
  getAuthUser,
  setAccessToken,
  setAuthUser,
  shopApi,
  userProfileApi,
} from './api/client'
import type {
  AuthUser,
  LoginResponse,
  ShopProfileResponse,
  TestAuthResponse,
  UserProfileResponse,
} from './api/types'
import './styles/auth.css'
import './styles/dashboard.css'
import './styles/products.css'
import './styles/pos.css'
import './styles/inventory.css'
import './styles/sales.css'
import './styles/customers.css'
import './styles/reports.css'
import './styles/settings.css'

export type AuthView =
  | 'login'
  | 'register'
  | 'dashboard'
  | 'products'
  | 'terminal'
  | 'inventory'
  | 'sales'
  | 'customers'
  | 'reports'
  | 'settings'

export const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => getAuthUser())
  const [testResult, setTestResult] = useState<TestAuthResponse | null>(null)
  const [shopProfile, setShopProfile] = useState<ShopProfileResponse | null>(null)
  const [shopLogoObjectUrl, setShopLogoObjectUrl] = useState<string | null>(null)
  const logoObjectUrlRef = useRef<string | null>(null)

  const [userProfile, setUserProfile] = useState<UserProfileResponse | null>(null)
  const [userPhotoObjectUrl, setUserPhotoObjectUrl] = useState<string | null>(null)
  const userPhotoUrlRef = useRef<string | null>(null)

  // Ref to trigger the Add Product modal from topnav button
  const addProductTriggerRef = useRef<(() => void) | null>(null)

  const setManagedObjectUrl = useCallback(
    (
      ref: React.MutableRefObject<string | null>,
      setter: React.Dispatch<React.SetStateAction<string | null>>,
      nextUrl: string | null
    ) => {
      if (ref.current && ref.current !== nextUrl) {
        window.URL.revokeObjectURL(ref.current)
      }
      ref.current = nextUrl
      setter(nextUrl)
    },
    []
  )

  const refreshShopLogo = useCallback(
    async (logoUrlHint: string | null) => {
      if (!logoUrlHint) {
        setManagedObjectUrl(logoObjectUrlRef, setShopLogoObjectUrl, null)
        return
      }
      const blobUrl = await shopApi.fetchLogoBlobUrl()
      setManagedObjectUrl(logoObjectUrlRef, setShopLogoObjectUrl, blobUrl)
    },
    [setManagedObjectUrl]
  )

  const refreshUserPhoto = useCallback(
    async (hasPhoto: boolean) => {
      if (!hasPhoto) {
        setManagedObjectUrl(userPhotoUrlRef, setUserPhotoObjectUrl, null)
        return
      }
      const blobUrl = await userProfileApi.fetchPhotoBlobUrl()
      setManagedObjectUrl(userPhotoUrlRef, setUserPhotoObjectUrl, blobUrl)
    },
    [setManagedObjectUrl]
  )

  const handleUserProfileUpdated = useCallback((updated: UserProfileResponse) => {
    setUserProfile(updated)
    if (updated.accessToken) {
      setAccessToken(updated.accessToken)
    }
    setCurrentUser((prev) => {
      if (!prev) return prev
      const nextUser: AuthUser = {
        ...prev,
        fullName: updated.fullName,
        email: updated.email,
        mustChangePassword: Boolean(updated.mustChangePassword),
      }
      setAuthUser(nextUser)
      return nextUser
    })
  }, [])

  const handleMandatoryPasswordChanged = useCallback(async () => {
    try {
      const refreshed = await userProfileApi.getMyProfile()
      handleUserProfileUpdated(refreshed)
    } catch {
      setUserProfile((prev) => (prev ? { ...prev, mustChangePassword: false } : prev))
      setCurrentUser((prev) => {
        if (!prev) return prev
        const nextUser: AuthUser = { ...prev, mustChangePassword: false }
        setAuthUser(nextUser)
        return nextUser
      })
    }
  }, [handleUserProfileUpdated])

  const activeUserId = currentUser?.userId ?? null
  const activeShopId = currentUser?.shopId ?? null

  // Load authenticated shop & user profile/images when session identity changes
  useEffect(() => {
    let cancelled = false
    if (!activeUserId) {
      setShopProfile(null)
      setUserProfile(null)
      setManagedObjectUrl(logoObjectUrlRef, setShopLogoObjectUrl, null)
      setManagedObjectUrl(userPhotoUrlRef, setUserPhotoObjectUrl, null)
      return
    }

    const loadSessionBranding = async () => {
      const [shopResult, userResult] = await Promise.allSettled([
        shopApi.getProfile(),
        userProfileApi.getMyProfile(),
      ])

      if (cancelled) return

      if (shopResult.status === 'fulfilled') {
        const sProfile = shopResult.value
        setShopProfile(sProfile)
        if (sProfile.logoUrl) {
          const logoBlob = await shopApi.fetchLogoBlobUrl()
          if (cancelled) {
            if (logoBlob) window.URL.revokeObjectURL(logoBlob)
            return
          }
          setManagedObjectUrl(logoObjectUrlRef, setShopLogoObjectUrl, logoBlob)
        } else {
          setManagedObjectUrl(logoObjectUrlRef, setShopLogoObjectUrl, null)
        }
      }

      if (userResult.status === 'fulfilled') {
        const uProfile = userResult.value
        setUserProfile(uProfile)
        if (uProfile.hasProfilePhoto) {
          const photoBlob = await userProfileApi.fetchPhotoBlobUrl()
          if (cancelled) {
            if (photoBlob) window.URL.revokeObjectURL(photoBlob)
            return
          }
          setManagedObjectUrl(userPhotoUrlRef, setUserPhotoObjectUrl, photoBlob)
        } else {
          setManagedObjectUrl(userPhotoUrlRef, setUserPhotoObjectUrl, null)
        }
      }
    }

    loadSessionBranding()
    return () => {
      cancelled = true
    }
  }, [activeUserId, activeShopId, setManagedObjectUrl])

  useEffect(() => {
    return () => {
      if (logoObjectUrlRef.current) {
        window.URL.revokeObjectURL(logoObjectUrlRef.current)
      }
      if (userPhotoUrlRef.current) {
        window.URL.revokeObjectURL(userPhotoUrlRef.current)
      }
    }
  }, [])

  const [view, setView] = useState<AuthView>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash
      if (getAuthUser()) {
        if (hash === '#dashboard') return 'dashboard'
        if (hash === '#terminal') return 'terminal'
        if (hash === '#inventory') return 'inventory'
        if (hash === '#sales') return 'sales'
        if (hash === '#customers') return 'customers'
        if (hash === '#reports') return 'reports'
        if (hash === '#settings') return 'settings'
        return 'products'
      }
      if (hash === '#register') {
        return 'register'
      }
    }
    return 'login'
  })

  // Synchronize view state with window hash and history
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash
      if (hash === '#register') {
        setView('register')
      } else if (hash === '#dashboard') {
        if (currentUser) {
          setView('dashboard')
        } else {
          window.location.hash = 'login'
          setView('login')
        }
      } else if (hash === '#terminal') {
        if (currentUser) {
          setView('terminal')
        } else {
          window.location.hash = 'login'
          setView('login')
        }
      } else if (hash === '#inventory') {
        if (currentUser) {
          setView('inventory')
        } else {
          window.location.hash = 'login'
          setView('login')
        }
      } else if (hash === '#sales') {
        if (currentUser) {
          setView('sales')
        } else {
          window.location.hash = 'login'
          setView('login')
        }
      } else if (hash === '#customers') {
        if (currentUser) {
          setView('customers')
        } else {
          window.location.hash = 'login'
          setView('login')
        }
      } else if (hash === '#reports') {
        if (currentUser) {
          setView('reports')
        } else {
          window.location.hash = 'login'
          setView('login')
        }
      } else if (hash === '#settings') {
        if (currentUser) {
          setView('settings')
        } else {
          window.location.hash = 'login'
          setView('login')
        }
      } else if (hash === '#products') {
        if (currentUser) {
          setView('products')
        } else {
          window.location.hash = 'login'
          setView('login')
        }
      } else {
        if (currentUser) {
          setView('products')
        } else {
          setView('login')
        }
      }
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [currentUser])

  const navigateTo = (targetView: AuthView) => {
    setView(targetView)
    if (typeof window !== 'undefined') {
      window.location.hash = targetView
    }
  }

  const handleLoginSuccess = (loginResp: LoginResponse, testResp: TestAuthResponse) => {
    const user: AuthUser = {
      userId: loginResp.userId,
      shopId: loginResp.shopId,
      fullName: loginResp.fullName,
      email: loginResp.email,
      role: loginResp.role,
      mustChangePassword: Boolean(loginResp.mustChangePassword),
    }
    setCurrentUser(user)
    setTestResult(testResp)
    // Land on the Products view directly on login (mandatory password change guard intercepts if needed)
    navigateTo('products')
  }

  const handleSignOut = () => {
    authApi.logout()
    setCurrentUser(null)
    setTestResult(null)
    setShopProfile(null)
    setUserProfile(null)
    setManagedObjectUrl(logoObjectUrlRef, setShopLogoObjectUrl, null)
    setManagedObjectUrl(userPhotoUrlRef, setUserPhotoObjectUrl, null)
    navigateTo('login')
  }

  // Mandatory First-Login Password Change Guard (frontend workflow enforcement)
  const requiresPasswordChange = Boolean(
    currentUser && (userProfile?.mustChangePassword ?? currentUser.mustChangePassword)
  )

  if (currentUser && requiresPasswordChange) {
    return (
      <ForcePasswordChangeScreen
        user={currentUser}
        onPasswordChanged={handleMandatoryPasswordChanged}
        onSignOut={handleSignOut}
      />
    )
  }

  // Authenticated Application Shell Views
  if (
    currentUser &&
    (view === 'products' ||
      view === 'dashboard' ||
      view === 'terminal' ||
      view === 'inventory' ||
      view === 'sales' ||
      view === 'customers' ||
      view === 'reports' ||
      view === 'settings')
  ) {
    const isProducts = view === 'products'
    const isTerminal = view === 'terminal'
    const isInventory = view === 'inventory'
    const isSales = view === 'sales'
    const isCustomers = view === 'customers'
    const isReports = view === 'reports'
    const isSettings = view === 'settings'

    return (
      <AppLayout
        user={currentUser}
        shopName={shopProfile?.name}
        shopLogoUrl={shopLogoObjectUrl}
        userPhotoUrl={userPhotoObjectUrl}
        activeNav={view}
        onNavigate={(itemKey: NavItemKey) => {
          if (itemKey === 'products') navigateTo('products')
          else if (itemKey === 'dashboard') navigateTo('dashboard')
          else if (itemKey === 'terminal') navigateTo('terminal')
          else if (itemKey === 'inventory') navigateTo('inventory')
          else if (itemKey === 'sales') navigateTo('sales')
          else if (itemKey === 'customers') navigateTo('customers')
          else if (itemKey === 'reports') navigateTo('reports')
          else if (itemKey === 'settings') navigateTo('settings')
        }}
        onSignOut={handleSignOut}
        onAddProductClick={
          isProducts ? () => addProductTriggerRef.current?.() : undefined
        }
        pageTitle={
          isProducts
            ? 'Product Management'
            : isTerminal
            ? 'POS Cashier Terminal'
            : isInventory
            ? 'Inventory Management'
            : isSales
            ? 'Sales Management'
            : isCustomers
            ? 'Customers'
            : isReports
            ? 'Reports & Insights'
            : isSettings
            ? 'Settings'
            : 'Sales Analytics Dashboard'
        }
        breadcrumb={{
          section: 'Workspace',
          page: isProducts
            ? 'Products'
            : isTerminal
            ? 'POS Terminal'
            : isInventory
            ? 'Inventory Management'
            : isSales
            ? 'Sales Management'
            : isCustomers
            ? 'Customers'
            : isReports
            ? 'Reports & Insights'
            : isSettings
            ? 'Settings'
            : 'Analytics Overview',
        }}
      >
        {isProducts ? (
          <ProductManagement
            onRegisterProductModalTrigger={(trigger) => {
              addProductTriggerRef.current = trigger
            }}
          />
        ) : isTerminal ? (
          <POSTerminal />
        ) : isInventory ? (
          <InventoryManagement onSignOut={handleSignOut} />
        ) : isSales ? (
          <SalesManagement onSignOut={handleSignOut} />
        ) : isCustomers ? (
          <CustomerManagement onSignOut={handleSignOut} />
        ) : isReports ? (
          <ReportsManagement user={currentUser} onSignOut={handleSignOut} />
        ) : isSettings ? (
          <SettingsManagement
            user={currentUser}
            shopProfile={shopProfile}
            shopLogoUrl={shopLogoObjectUrl}
            userProfile={userProfile}
            userPhotoUrl={userPhotoObjectUrl}
            onShopProfileUpdated={setShopProfile}
            onShopLogoUpdated={refreshShopLogo}
            onUserProfileUpdated={handleUserProfileUpdated}
            onUserPhotoUpdated={refreshUserPhoto}
          />
        ) : (
          <Dashboard
            user={currentUser}
            testResponse={testResult}
            onSignOut={handleSignOut}
            onNavigateToProducts={() => navigateTo('products')}
            onNavigateToTerminal={() => navigateTo('terminal')}
          />
        )}
      </AppLayout>
    )
  }

  // Unauthenticated Authentication / Registration View
  return (
    <main className="nex-auth-layout">
      {/* Left Column: Focused SaaS POS Authentication / Registration */}
      <section
        className="nex-auth-layout__form-pane"
        aria-label={view === 'login' ? 'Sign in to POS terminal' : 'Register your shop'}
      >
        {view === 'login' ? (
          <LoginForm
            onNavigateToRegister={() => navigateTo('register')}
            onLoginSuccess={handleLoginSuccess}
          />
        ) : (
          <RegisterForm onNavigateToLogin={() => navigateTo('login')} />
        )}
      </section>

      {/* Right Column: Hero Showcase & Supermarket Background */}
      <section
        className="nex-auth-layout__showcase-pane"
        aria-label="POS System Highlights and Merchant Onboarding"
      >
        <POSFeatureShowcase mode={view === 'register' ? 'register' : 'login'} />
      </section>
    </main>
  )
}

export default App
