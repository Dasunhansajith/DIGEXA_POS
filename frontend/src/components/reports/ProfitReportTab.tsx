import React from 'react'
import {
  TrendingUp,
  CheckCircle2,
  DollarSign,
  ShieldAlert,
  Percent,
  Layers,
} from 'lucide-react'
import type { ProfitReportResponse } from '../../api/types'
import { formatLKR } from '../pos/types'

interface ProfitReportTabProps {
  data: ProfitReportResponse | null
  isLoading: boolean
}

export const ProfitReportTab: React.FC<ProfitReportTabProps> = ({ data, isLoading }) => {
  if (isLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div className="digexa-reports-kpis">
          {[1, 2, 3].map((i) => (
            <div key={i} className="digexa-reports-kpi-card">
              <div className="digexa-reports-skeleton" style={{ height: '18px', width: '40%' }} />
              <div className="digexa-reports-skeleton" style={{ height: '36px', width: '60%' }} />
            </div>
          ))}
        </div>
        <div className="digexa-reports-card">
          <div className="digexa-reports-skeleton" style={{ height: '240px', width: '100%' }} />
        </div>
      </div>
    )
  }

  const revenue = data?.totalRevenue ?? 0
  const requirements = data?.requirements && data.requirements.length > 0
    ? data.requirements
    : [
        'Add cost_price column to products table in a future migration',
        'Capture unit_cost snapshot on sale_items table at checkout time',
        'Track purchase order and inventory receipt batch costs',
      ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Informative KPI Cards without fake calculations */}
      <div className="digexa-reports-kpis">
        <div className="digexa-reports-kpi-card">
          <div className="digexa-reports-kpi-card__header">
            <span className="digexa-reports-kpi-card__title">Total Revenue</span>
            <div className="digexa-reports-kpi-card__icon digexa-reports-kpi-card__icon--emerald">
              <TrendingUp size={20} />
            </div>
          </div>
          <div className="digexa-reports-kpi-card__value">{formatLKR(revenue)}</div>
          <span className="digexa-reports-kpi-card__subtitle">Gross sales in selected timeline</span>
        </div>

        <div className="digexa-reports-kpi-card" style={{ background: '#f8fafc' }}>
          <div className="digexa-reports-kpi-card__header">
            <span className="digexa-reports-kpi-card__title">Cost of Goods Sold (COGS)</span>
            <div className="digexa-reports-kpi-card__icon digexa-reports-kpi-card__icon--amber">
              <DollarSign size={20} />
            </div>
          </div>
          <div className="digexa-reports-kpi-card__value" style={{ color: '#94a3b8', fontSize: '1.35rem' }}>
            Unavailable
          </div>
          <span className="digexa-reports-kpi-card__subtitle">Item cost tracking not yet enabled</span>
        </div>

        <div className="digexa-reports-kpi-card" style={{ background: '#f8fafc' }}>
          <div className="digexa-reports-kpi-card__header">
            <span className="digexa-reports-kpi-card__title">Gross Profit & Margin</span>
            <div className="digexa-reports-kpi-card__icon digexa-reports-kpi-card__icon--purple">
              <Percent size={20} />
            </div>
          </div>
          <div className="digexa-reports-kpi-card__value" style={{ color: '#94a3b8', fontSize: '1.35rem' }}>
            Unavailable
          </div>
          <span className="digexa-reports-kpi-card__subtitle">Cannot calculate without verified cost</span>
        </div>
      </div>

      {/* Professional Informational Empty State Card */}
      <div className="digexa-profit-unavailable-card">
        <div className="digexa-profit-unavailable-icon">
          <ShieldAlert size={32} />
        </div>
        <h2 className="digexa-profit-unavailable-title">
          Profit reporting is not available yet.
        </h2>
        <p className="digexa-profit-unavailable-subtitle">
          Purchase costs and historical item cost snapshots must be recorded before accurate gross
          profit can be calculated. In compliance with strict financial integrity standards, DIGEXA
          POS never presents gross sales as profit or assumes zero inventory cost.
        </p>

        <div className="digexa-profit-requirements-box">
          <div className="digexa-profit-requirements-title">
            <Layers size={16} />
            <span>Prerequisites for Accurate Profit Calculation</span>
          </div>
          <ul className="digexa-profit-requirements-list">
            {requirements.map((req, idx) => (
              <li key={idx} className="digexa-profit-requirements-item">
                <CheckCircle2 size={16} />
                <span>{req}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
