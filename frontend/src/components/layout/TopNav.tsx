import React, { useEffect, useState } from 'react'
import { Laptop, Menu, Moon, Plus, Store, Sun } from 'lucide-react'
import type { AuthUser } from '../../api/types'
import type { NavItemKey } from './Sidebar'

const THEME_STORAGE_KEY = 'digexa-theme'

interface TopNavProps {
  user: AuthUser | null
  shopName?: string | null
  shopLogoUrl?: string | null
  userPhotoUrl?: string | null
  activeNav?: NavItemKey
  onNavigate?: (item: NavItemKey) => void
  onOpenMobileMenu: () => void
  onAddProductClick?: () => void
  breadcrumb?: { section: string; page: string }
  title?: string
}

export const TopNav: React.FC<TopNavProps> = ({
  user,
  shopName,
  shopLogoUrl,
  userPhotoUrl,
  activeNav,
  onNavigate,
  onOpenMobileMenu,
  onAddProductClick,
  breadcrumb = { section: 'Workspace', page: 'Products' },
  title = 'Product Management',
}) => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light'
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    return saved === 'dark' ? 'dark' : 'light'
  })

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', theme)
      document.documentElement.classList.toggle('dark', theme === 'dark')
    }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme)
    }
  }, [theme])

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }
  const getInitials = (name?: string) => {
    if (!name) return 'ME'
    return name
      .split(' ')
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase()
  }

  return (
    <header className="digexa-topnav">
      {/* Left: Mobile trigger & Breadcrumbs */}
      <div className="digexa-topnav__left">
        <button
          type="button"
          className="digexa-mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Open sidebar menu"
        >
          <Menu size={20} />
        </button>

        <div className="digexa-breadcrumbs-wrap">
          <nav className="digexa-breadcrumbs" aria-label="Breadcrumb">
            <span className="digexa-breadcrumb__item">{breadcrumb.section}</span>
            <span className="digexa-breadcrumb__sep">/</span>
            <span className="digexa-breadcrumb__item digexa-breadcrumb__item--active">
              {breadcrumb.page}
            </span>
          </nav>
          <h1 className="digexa-page-title">{title}</h1>
        </div>
      </div>

      {/* Right: Shop Pill & Actions */}
      <div className="digexa-topnav__right">
        {/* Quick Open POS Terminal Shortcut */}
        {onNavigate && activeNav !== 'terminal' && (
          <button
            type="button"
            className="digexa-quick-pos-btn"
            onClick={() => onNavigate('terminal')}
            title="Launch POS Cashier Terminal"
          >
            <Laptop size={14} />
            <span className="hidden-mobile">Open POS</span>
          </button>
        )}

        {/* Active Shop Badge */}
        <button
          type="button"
          className="digexa-shop-badge"
          onClick={() => onNavigate?.('settings')}
          title={shopName ? `${shopName} — View Shop Profile` : 'View Shop Profile'}
        >
          {shopLogoUrl ? (
            <img
              src={shopLogoUrl}
              alt={shopName ? `${shopName} Logo` : 'Shop Logo'}
              className="digexa-shop-badge__logo"
            />
          ) : (
            <Store size={14} className="digexa-shop-badge__icon" />
          )}
          <span className="digexa-shop-badge__name">
            {shopName || `Shop #${user?.shopId ?? 1}`}
          </span>
          <span className="digexa-shop-badge__dot" />
        </button>

        {/* Quick Add Product Button */}
        {onAddProductClick && (
          <button
            type="button"
            className="digexa-btn digexa-btn--primary digexa-btn--sm"
            onClick={onAddProductClick}
          >
            <Plus size={15} />
            <span className="hidden-mobile">New Product</span>
          </button>
        )}

        {/* Light / Dark Theme Switcher */}
        <button
          type="button"
          className="digexa-theme-toggle-btn"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        {/* User Avatar Chip */}
        <button
          type="button"
          className="digexa-user-avatar-chip"
          onClick={() => onNavigate?.('settings')}
          title={`${user?.fullName || 'User'} (${user?.role || 'OWNER'}) — Profile & Settings`}
          aria-label="Open My Profile & Settings"
        >
          {userPhotoUrl ? (
            <img
              src={userPhotoUrl}
              alt={user?.fullName ? `${user.fullName} avatar` : 'User avatar'}
              className="digexa-user-avatar-img"
            />
          ) : (
            <span className="digexa-user-avatar-chip__initials">
              {getInitials(user?.fullName)}
            </span>
          )}
        </button>
      </div>
    </header>
  )
}
