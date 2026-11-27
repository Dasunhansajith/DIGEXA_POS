import React, { useState } from 'react'
import { Sidebar, type NavItemKey } from './Sidebar'
import { TopNav } from './TopNav'
import type { AuthUser } from '../../api/types'

interface AppLayoutProps {
  user: AuthUser | null
  shopName?: string | null
  shopLogoUrl?: string | null
  userPhotoUrl?: string | null
  activeNav: NavItemKey
  onNavigate: (item: NavItemKey) => void
  onSignOut: () => void
  onAddProductClick?: () => void
  pageTitle?: string
  breadcrumb?: { section: string; page: string }
  children: React.ReactNode
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  user,
  shopName,
  shopLogoUrl,
  userPhotoUrl,
  activeNav,
  onNavigate,
  onSignOut,
  onAddProductClick,
  pageTitle,
  breadcrumb,
  children,
}) => {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const isPosMode = activeNav === 'terminal'

  return (
    <div className={`digexa-app-shell ${isPosMode ? 'digexa-app-shell--pos' : ''}`}>
      {/* Sidebar */}
      <Sidebar
        activeItem={activeNav}
        onNavigate={onNavigate}
        user={user}
        shopName={shopName}
        shopLogoUrl={shopLogoUrl}
        userPhotoUrl={userPhotoUrl}
        onSignOut={onSignOut}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main Container */}
      <div className={`digexa-app-main ${isPosMode ? 'digexa-app-main--pos' : ''}`}>
        {/* Top Navbar */}
        <TopNav
          user={user}
          shopName={shopName}
          shopLogoUrl={shopLogoUrl}
          userPhotoUrl={userPhotoUrl}
          activeNav={activeNav}
          onNavigate={onNavigate}
          onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
          onAddProductClick={onAddProductClick}
          title={pageTitle}
          breadcrumb={breadcrumb}
        />

        {/* Page Viewport */}
        <main className={`digexa-content-viewport ${isPosMode ? 'digexa-content-viewport--pos' : ''}`}>
          {children}
        </main>
      </div>
    </div>
  )
}

