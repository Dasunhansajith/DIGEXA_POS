import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Users,
  UserCheck,
  UserX,
  UserPlus,
  Search,
  RefreshCw,
  Pencil,
  KeyRound,
  AlertTriangle,
  RotateCcw,
  Lock,
  CheckCircle2,
  Clock,
} from 'lucide-react'
import type { AuthUser, StaffMemberResponse } from '../../api/types'
import { staffApi, ApiError } from '../../api/client'
import type { ToastType } from '../common/Toast'
import {
  AddCashierModal,
  EditCashierModal,
  ResetCashierPasswordModal,
  DeactivateConfirmModal,
} from './StaffModals'

interface StaffManagementSectionProps {
  user: AuthUser | null
  onToast: (type: ToastType, title: string, message?: string) => void
}

type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE'

const getInitials = (name?: string): string => {
  if (!name) return 'CS'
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
  const d = new Date(isoString)
  if (Number.isNaN(d.getTime())) return isoString
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export const StaffManagementSection: React.FC<StaffManagementSectionProps> = ({
  user,
  onToast,
}) => {
  const isOwner = user?.role?.toUpperCase() === 'OWNER'

  const [staffList, setStaffList] = useState<StaffMemberResponse[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')

  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [editingCashier, setEditingCashier] = useState<StaffMemberResponse | null>(null)
  const [resetPwdCashier, setResetPwdCashier] = useState<StaffMemberResponse | null>(null)
  const [deactivateTarget, setDeactivateTarget] = useState<StaffMemberResponse | null>(null)
  const [togglingStaffId, setTogglingStaffId] = useState<number | null>(null)

  const fetchStaff = useCallback(
    async (isManualRefresh = false) => {
      if (!isOwner) {
        setIsLoading(false)
        return
      }
      if (isManualRefresh) {
        setIsRefreshing(true)
      } else {
        setIsLoading(true)
      }
      setLoadError(null)
      try {
        const list = await staffApi.getAll()
        setStaffList(list)
      } catch (err: unknown) {
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Unable to load staff accounts. Please try again.'
        setLoadError(msg)
      } finally {
        setIsLoading(false)
        setIsRefreshing(false)
      }
    },
    [isOwner]
  )

  useEffect(() => {
    fetchStaff(false)
  }, [fetchStaff])

  const counts = useMemo(() => {
    const total = staffList.length
    const active = staffList.filter((s) => s.active).length
    return {
      total,
      active,
      inactive: total - active,
    }
  }, [staffList])

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return staffList.filter((member) => {
      if (statusFilter === 'ACTIVE' && !member.active) return false
      if (statusFilter === 'INACTIVE' && member.active) return false
      if (q) {
        const matchesName = member.fullName.toLowerCase().includes(q)
        const matchesEmail = member.email.toLowerCase().includes(q)
        return matchesName || matchesEmail
      }
      return true
    })
  }, [staffList, searchQuery, statusFilter])

  const handleActivateCashier = async (member: StaffMemberResponse) => {
    if (!isOwner || togglingStaffId !== null) return
    setTogglingStaffId(member.id)
    try {
      await staffApi.updateStatus(member.id, { active: true })
      await fetchStaff(true)
      onToast(
        'success',
        'Cashier Activated',
        `${member.fullName} can now sign in to the POS terminal again.`
      )
    } catch (err: unknown) {
      const msg =
        err instanceof ApiError ? err.message : 'Failed to activate cashier account.'
      onToast('error', 'Activation Failed', msg)
    } finally {
      setTogglingStaffId(null)
    }
  }

  const handleConfirmDeactivate = async () => {
    if (!isOwner || !deactivateTarget || togglingStaffId !== null) return
    setTogglingStaffId(deactivateTarget.id)
    try {
      await staffApi.updateStatus(deactivateTarget.id, { active: false })
      const name = deactivateTarget.fullName
      setDeactivateTarget(null)
      await fetchStaff(true)
      onToast('info', 'Cashier Deactivated', `${name} has been deactivated and signed out.`)
    } catch (err: unknown) {
      const msg =
        err instanceof ApiError ? err.message : 'Failed to deactivate cashier account.'
      onToast('error', 'Deactivation Failed', msg)
      setDeactivateTarget(null)
    } finally {
      setTogglingStaffId(null)
    }
  }

  if (!isOwner) {
    return (
      <div className="digexa-settings-card">
        <div className="digexa-settings-banner digexa-settings-banner--warning">
          <Lock size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Access Restricted:</strong> Only the Shop <strong>OWNER</strong> can view or
            manage staff cashier accounts.
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* 1. Staff KPI Cards */}
      <div className="digexa-staff-kpis">
        <div className="digexa-staff-kpi-card">
          <div>
            <div className="digexa-staff-kpi-label">Total Cashiers</div>
            <div className="digexa-staff-kpi-value">{counts.total}</div>
          </div>
          <div className="digexa-staff-kpi-icon digexa-staff-kpi-icon--blue">
            <Users size={20} />
          </div>
        </div>

        <div className="digexa-staff-kpi-card">
          <div>
            <div className="digexa-staff-kpi-label">Active Cashiers</div>
            <div className="digexa-staff-kpi-value" style={{ color: '#047857' }}>
              {counts.active}
            </div>
          </div>
          <div className="digexa-staff-kpi-icon digexa-staff-kpi-icon--emerald">
            <UserCheck size={20} />
          </div>
        </div>

        <div className="digexa-staff-kpi-card">
          <div>
            <div className="digexa-staff-kpi-label">Inactive Cashiers</div>
            <div className="digexa-staff-kpi-value" style={{ color: '#64748b' }}>
              {counts.inactive}
            </div>
          </div>
          <div className="digexa-staff-kpi-icon digexa-staff-kpi-icon--slate">
            <UserX size={20} />
          </div>
        </div>
      </div>

      {/* 2. Main Staff List Card */}
      <div className="digexa-settings-card">
        <div className="digexa-settings-card__header">
          <div>
            <h2 className="digexa-settings-card__title">Cashier Staff Directory</h2>
            <p className="digexa-settings-card__desc">
              Create, edit, reset passwords, and control POS access for cashiers in your shop.
            </p>
          </div>
          <button
            type="button"
            className="digexa-settings-btn digexa-settings-btn--primary"
            onClick={() => setIsAddModalOpen(true)}
          >
            <UserPlus size={16} />
            <span>Add Cashier</span>
          </button>
        </div>

        {/* Search, Status Filter & Refresh Toolbar */}
        <div className="digexa-staff-toolbar">
          <div className="digexa-staff-toolbar__left">
            <div className="digexa-staff-search-wrap">
              <Search size={15} className="digexa-staff-search-icon" />
              <input
                type="text"
                className="digexa-staff-search-input"
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search cashiers"
              />
            </div>

            <div className="digexa-staff-filter-pills" role="group" aria-label="Status filter">
              {(['ALL', 'ACTIVE', 'INACTIVE'] as StatusFilter[]).map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`digexa-staff-filter-pill ${
                    statusFilter === status ? 'digexa-staff-filter-pill--active' : ''
                  }`}
                  onClick={() => setStatusFilter(status)}
                >
                  {status === 'ALL' ? 'All' : status === 'ACTIVE' ? 'Active' : 'Inactive'}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="digexa-settings-btn digexa-settings-btn--secondary"
            onClick={() => fetchStaff(true)}
            disabled={isLoading || isRefreshing}
          >
            <RefreshCw size={15} className={isRefreshing ? 'digexa-spin' : ''} />
            <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>

        {/* Content States: Loading / Error / Empty / Table */}
        {isLoading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="digexa-settings-skeleton"
                style={{ height: '56px', width: '100%' }}
              />
            ))}
          </div>
        ) : loadError ? (
          <div className="digexa-settings-banner digexa-settings-banner--error">
            <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ flex: 1 }}>
              <strong>Unable to load staff list</strong>
              <div>{loadError}</div>
            </div>
            <button
              type="button"
              className="digexa-settings-btn digexa-settings-btn--secondary"
              onClick={() => fetchStaff(false)}
            >
              <RotateCcw size={15} />
              <span>Retry</span>
            </button>
          </div>
        ) : filteredStaff.length === 0 ? (
          <div className="digexa-coming-soon-card" style={{ padding: '2.5rem 1.5rem' }}>
            <div className="digexa-coming-soon-icon">
              <Users size={26} />
            </div>
            <h3 className="digexa-coming-soon-title" style={{ fontSize: '1.1rem' }}>
              {staffList.length === 0
                ? 'No Cashiers Added Yet'
                : 'No Matching Cashiers Found'}
            </h3>
            <p className="digexa-coming-soon-desc">
              {staffList.length === 0
                ? 'Add your first cashier account to allow staff members to sign in and process POS sales.'
                : 'Try adjusting your search query or status filter to locate the staff account.'}
            </p>
            {staffList.length === 0 && (
              <button
                type="button"
                className="digexa-settings-btn digexa-settings-btn--primary"
                style={{ marginTop: '0.4rem' }}
                onClick={() => setIsAddModalOpen(true)}
              >
                <UserPlus size={15} />
                <span>Add First Cashier</span>
              </button>
            )}
          </div>
        ) : (
          <div className="digexa-staff-table-wrap">
            <table className="digexa-staff-table">
              <thead>
                <tr>
                  <th>Staff Member</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Created Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStaff.map((member) => {
                  const isBusy = togglingStaffId === member.id
                  return (
                    <tr key={member.id}>
                      <td>
                        <div className="digexa-staff-member-cell">
                          <div
                            className={`digexa-staff-avatar ${
                              !member.active ? 'digexa-staff-avatar--inactive' : ''
                            }`}
                          >
                            {getInitials(member.fullName)}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>
                              {member.fullName}
                            </div>
                            {member.mustChangePassword && (
                              <div className="digexa-staff-temp-tag">
                                <Clock size={11} />
                                <span>Password reset pending</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>{member.email}</td>
                      <td>
                        <span className="digexa-role-badge digexa-role-badge--cashier">
                          {member.role}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`digexa-staff-status-badge ${
                            member.active
                              ? 'digexa-staff-status-badge--active'
                              : 'digexa-staff-status-badge--inactive'
                          }`}
                        >
                          {member.active ? (
                            <>
                              <CheckCircle2 size={12} />
                              <span>ACTIVE</span>
                            </>
                          ) : (
                            <>
                              <UserX size={12} />
                              <span>INACTIVE</span>
                            </>
                          )}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap', color: '#64748b' }}>
                        {formatCreatedDate(member.createdAt)}
                      </td>
                      <td>
                        <div className="digexa-staff-actions">
                          <button
                            type="button"
                            className="digexa-staff-icon-btn"
                            onClick={() => setEditingCashier(member)}
                            disabled={isBusy}
                            title="Edit Cashier"
                          >
                            <Pencil size={13} />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            className="digexa-staff-icon-btn"
                            onClick={() => setResetPwdCashier(member)}
                            disabled={isBusy}
                            title="Reset Password"
                          >
                            <KeyRound size={13} />
                            <span>Reset Password</span>
                          </button>

                          {member.active ? (
                            <button
                              type="button"
                              className="digexa-staff-icon-btn digexa-staff-icon-btn--danger"
                              onClick={() => setDeactivateTarget(member)}
                              disabled={isBusy}
                              title="Deactivate Cashier"
                            >
                              <UserX size={13} />
                              <span>Deactivate</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="digexa-staff-icon-btn digexa-staff-icon-btn--emerald"
                              onClick={() => handleActivateCashier(member)}
                              disabled={isBusy}
                              title="Activate Cashier"
                            >
                              <UserCheck size={13} />
                              <span>{isBusy ? 'Updating...' : 'Activate'}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      <AddCashierModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onCreated={() => fetchStaff(true)}
        onSuccessToast={(title, msg) => onToast('success', title, msg)}
      />

      <EditCashierModal
        cashier={editingCashier}
        onClose={() => setEditingCashier(null)}
        onUpdated={() => fetchStaff(true)}
        onSuccessToast={(title, msg) => onToast('success', title, msg)}
      />

      <ResetCashierPasswordModal
        cashier={resetPwdCashier}
        onClose={() => setResetPwdCashier(null)}
        onResetComplete={() => fetchStaff(true)}
        onSuccessToast={(title, msg) => onToast('info', title, msg)}
      />

      <DeactivateConfirmModal
        cashier={deactivateTarget}
        isProcessing={togglingStaffId !== null}
        onCancel={() => setDeactivateTarget(null)}
        onConfirm={handleConfirmDeactivate}
      />
    </div>
  )
}
