import React, { useState } from 'react'
import {
  Download,
  X,
  FileSpreadsheet,
  TrendingUp,
  Package,
  Boxes,
  Lock,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import { reportsApi } from '../../api/client'
import type { ReportExportType, ReportPeriod } from '../../api/types'

interface ExportReportModalProps {
  isOpen: boolean
  onClose: () => void
  isOwner: boolean
  selectedPeriod: ReportPeriod
  customStartDate: string
  customEndDate: string
}

export const ExportReportModal: React.FC<ExportReportModalProps> = ({
  isOpen,
  onClose,
  isOwner,
  selectedPeriod,
  customStartDate,
  customEndDate,
}) => {
  const [exportType, setExportType] = useState<ReportExportType>(isOwner ? 'sales' : 'products')
  const [isExporting, setIsExporting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  if (!isOpen) return null

  const handleDownload = async () => {
    setIsExporting(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const { blob, filename } = await reportsApi.exportReport({
        type: exportType,
        period: selectedPeriod,
        startDate: selectedPeriod === 'custom' ? customStartDate : undefined,
        endDate: selectedPeriod === 'custom' ? customEndDate : undefined,
      })

      // Native browser Blob download
      const blobUrl = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(blobUrl)

      setSuccessMessage(`Successfully exported ${filename}`)
      setTimeout(() => {
        onClose()
      }, 1400)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to export CSV report'
      setErrorMessage(msg)
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="digexa-modal-backdrop" onClick={onClose}>
      <div
        className="digexa-export-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
      >
        <div className="digexa-export-modal__header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileSpreadsheet size={20} color="#059669" />
            <h3 id="export-modal-title" className="digexa-export-modal__title">
              Export Report to CSV
            </h3>
          </div>
          <button
            type="button"
            className="digexa-export-modal__close-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="digexa-export-modal__body">
          <p style={{ margin: 0, fontSize: '0.8125rem', color: '#64748b', lineHeight: 1.45 }}>
            Generate a clean, RFC 4180-compliant CSV report with built-in formula injection
            protection. Downloaded file will reflect your currently active reporting timeline:
            <strong style={{ color: '#0f172a' }}>
              {' '}
              {selectedPeriod === 'custom'
                ? `${customStartDate} to ${customEndDate}`
                : selectedPeriod.toUpperCase()}
            </strong>
          </p>

          {/* Export Type Selection */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {/* Sales CSV Option */}
            <label
              className={`digexa-export-type-option ${
                exportType === 'sales' ? 'digexa-export-type-option--selected' : ''
              } ${!isOwner ? 'digexa-export-type-option--disabled' : ''}`}
            >
              <input
                type="radio"
                name="exportType"
                value="sales"
                disabled={!isOwner}
                checked={exportType === 'sales'}
                onChange={() => isOwner && setExportType('sales')}
              />
              <div className="digexa-export-type-info">
                <span className="digexa-export-type-name">
                  <TrendingUp size={16} color="#059669" />
                  <span>Sales & Transactions Report</span>
                  {!isOwner && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        fontSize: '0.675rem',
                        background: '#fef3c7',
                        color: '#b45309',
                        padding: '0.1rem 0.4rem',
                        borderRadius: '4px',
                      }}
                    >
                      <Lock size={10} /> Owner Only
                    </span>
                  )}
                </span>
                <span className="digexa-export-type-desc">
                  Total revenue, average order value, daily breakdown, and payment method statistics.
                </span>
              </div>
            </label>

            {/* Products CSV Option */}
            <label
              className={`digexa-export-type-option ${
                exportType === 'products' ? 'digexa-export-type-option--selected' : ''
              }`}
            >
              <input
                type="radio"
                name="exportType"
                value="products"
                checked={exportType === 'products'}
                onChange={() => setExportType('products')}
              />
              <div className="digexa-export-type-info">
                <span className="digexa-export-type-name">
                  <Package size={16} color="#2563eb" />
                  <span>Product Performance Report</span>
                </span>
                <span className="digexa-export-type-desc">
                  Best-selling items, quantities sold, revenue per product, and category performance.
                </span>
              </div>
            </label>

            {/* Inventory CSV Option */}
            <label
              className={`digexa-export-type-option ${
                exportType === 'inventory' ? 'digexa-export-type-option--selected' : ''
              }`}
            >
              <input
                type="radio"
                name="exportType"
                value="inventory"
                checked={exportType === 'inventory'}
                onChange={() => setExportType('inventory')}
              />
              <div className="digexa-export-type-info">
                <span className="digexa-export-type-name">
                  <Boxes size={16} color="#9333ea" />
                  <span>Inventory Status Report</span>
                </span>
                <span className="digexa-export-type-desc">
                  Current stock counts, retail valuation, low-stock alerts, and out-of-stock items.
                </span>
              </div>
            </label>
          </div>

          {/* Feedback messages */}
          {errorMessage && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                color: '#dc2626',
                background: '#fef2f2',
                padding: '0.65rem 0.85rem',
                borderRadius: '8px',
                fontSize: '0.8125rem',
              }}
            >
              <AlertCircle size={16} />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                color: '#059669',
                background: '#ecfdf5',
                padding: '0.65rem 0.85rem',
                borderRadius: '8px',
                fontSize: '0.8125rem',
              }}
            >
              <CheckCircle2 size={16} />
              <span>{successMessage}</span>
            </div>
          )}
        </div>

        <div className="digexa-export-modal__footer">
          <button
            type="button"
            className="digexa-reports-btn digexa-reports-btn--secondary"
            onClick={onClose}
            disabled={isExporting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="digexa-reports-btn digexa-reports-btn--primary"
            onClick={handleDownload}
            disabled={isExporting}
          >
            {isExporting ? (
              <>
                <Loader2 size={16} className="digexa-spin" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download size={16} />
                <span>Download CSV</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

