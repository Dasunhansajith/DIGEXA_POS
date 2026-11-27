import React, { useState, useMemo, useRef } from 'react'
import {
  TrendingUp,
  Receipt,
  ShoppingBag,
  PackageCheck,
  CreditCard,
  Banknote,
  Sparkles,
} from 'lucide-react'
import type { SalesReportResponse } from '../../api/types'
import { formatLKR } from '../pos/types'

interface SalesReportTabProps {
  data: SalesReportResponse | null
  isLoading: boolean
}

type ChartMetric = 'revenue' | 'transactions' | 'items'

export const SalesReportTab: React.FC<SalesReportTabProps> = ({ data, isLoading }) => {
  const [metric, setMetric] = useState<ChartMetric>('revenue')
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)

  const dailyList = useMemo(() => data?.dailyBreakdown || [], [data])

  // Chart dimensions
  const width = 800
  const height = 280
  const padding = { top: 25, right: 25, bottom: 45, left: 75 }
  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom

  const metricValues = useMemo(() => {
    return dailyList.map((d) => {
      if (metric === 'revenue') return d.revenue
      if (metric === 'transactions') return d.transactions
      return d.itemsSold
    })
  }, [dailyList, metric])

  const maxValue = useMemo(() => {
    const rawMax = Math.max(...metricValues, 0)
    if (rawMax === 0) return metric === 'revenue' ? 1000 : 10
    return Math.ceil(rawMax * 1.15)
  }, [metricValues, metric])

  // Peak metric day
  const peakDay = useMemo(() => {
    if (dailyList.length === 0) return null
    let maxIdx = 0
    let maxVal = -1
    metricValues.forEach((val, idx) => {
      if (val > maxVal) {
        maxVal = val
        maxIdx = idx
      }
    })
    return {
      date: dailyList[maxIdx]?.date || '',
      value: maxVal,
    }
  }, [dailyList, metricValues])

  // Generate SVG coordinates
  const points = useMemo(() => {
    if (dailyList.length === 0) return []
    if (dailyList.length === 1) {
      const y = padding.top + chartHeight - (metricValues[0] / maxValue) * chartHeight
      return [{ x: padding.left + chartWidth / 2, y, raw: dailyList[0], val: metricValues[0] }]
    }
    const step = chartWidth / (dailyList.length - 1)
    return dailyList.map((day, idx) => {
      const x = padding.left + idx * step
      const y = padding.top + chartHeight - (metricValues[idx] / maxValue) * chartHeight
      return { x, y, raw: day, val: metricValues[idx] }
    })
  }, [dailyList, metricValues, maxValue, chartWidth, chartHeight, padding])

  const pathD = useMemo(() => {
    if (points.length < 2) return ''
    return points.reduce((acc, pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`
      return `${acc} L ${pt.x} ${pt.y}`
    }, '')
  }, [points])

  const areaD = useMemo(() => {
    if (points.length < 2) return ''
    const first = points[0]
    const last = points[points.length - 1]
    const baseline = padding.top + chartHeight
    return `${pathD} L ${last.x} ${baseline} L ${first.x} ${baseline} Z`
  }, [pathD, points, padding, chartHeight])

  const yTicks = useMemo(() => {
    return [0, 0.25, 0.5, 0.75, 1].map((pct) => {
      const val = maxValue * pct
      const y = padding.top + chartHeight - pct * chartHeight
      return { val, y }
    })
  }, [maxValue, chartHeight, padding])

  if (isLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div className="digexa-reports-kpis">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="digexa-reports-kpi-card">
              <div className="digexa-reports-skeleton" style={{ height: '18px', width: '40%' }} />
              <div className="digexa-reports-skeleton" style={{ height: '36px', width: '70%' }} />
              <div className="digexa-reports-skeleton" style={{ height: '14px', width: '50%' }} />
            </div>
          ))}
        </div>
        <div className="digexa-reports-grid-2col">
          <div className="digexa-reports-card" style={{ minHeight: '340px' }}>
            <div className="digexa-reports-skeleton" style={{ height: '100%', width: '100%' }} />
          </div>
          <div className="digexa-reports-card" style={{ minHeight: '340px' }}>
            <div className="digexa-reports-skeleton" style={{ height: '100%', width: '100%' }} />
          </div>
        </div>
      </div>
    )
  }

  const revenue = data?.totalRevenue ?? 0
  const txCount = data?.totalTransactions ?? 0
  const aov = data?.averageOrderValue ?? 0
  const itemsSold = data?.totalItemsSold ?? 0
  const paymentBreakdown = data?.paymentMethodBreakdown || []

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* KPI Cards */}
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

        <div className="digexa-reports-kpi-card">
          <div className="digexa-reports-kpi-card__header">
            <span className="digexa-reports-kpi-card__title">Total Transactions</span>
            <div className="digexa-reports-kpi-card__icon digexa-reports-kpi-card__icon--blue">
              <Receipt size={20} />
            </div>
          </div>
          <div className="digexa-reports-kpi-card__value">{txCount.toLocaleString()}</div>
          <span className="digexa-reports-kpi-card__subtitle">Completed cashier checkouts</span>
        </div>

        <div className="digexa-reports-kpi-card">
          <div className="digexa-reports-kpi-card__header">
            <span className="digexa-reports-kpi-card__title">Average Order Value</span>
            <div className="digexa-reports-kpi-card__icon digexa-reports-kpi-card__icon--purple">
              <ShoppingBag size={20} />
            </div>
          </div>
          <div className="digexa-reports-kpi-card__value">{formatLKR(aov)}</div>
          <span className="digexa-reports-kpi-card__subtitle">Revenue per customer transaction</span>
        </div>

        <div className="digexa-reports-kpi-card">
          <div className="digexa-reports-kpi-card__header">
            <span className="digexa-reports-kpi-card__title">Items Sold</span>
            <div className="digexa-reports-kpi-card__icon digexa-reports-kpi-card__icon--amber">
              <PackageCheck size={20} />
            </div>
          </div>
          <div className="digexa-reports-kpi-card__value">{itemsSold.toLocaleString()}</div>
          <span className="digexa-reports-kpi-card__subtitle">Total units scanned & processed</span>
        </div>
      </div>

      {/* Chart and Payment Breakdown Grid */}
      <div className="digexa-reports-grid-2col">
        {/* Daily Revenue Trend Chart */}
        <div className="digexa-reports-card">
          <div className="digexa-reports-card__header">
            <div>
              <h3 className="digexa-reports-card__title">Daily Sales Performance</h3>
              <p className="digexa-reports-card__desc">
                Continuous breakdown across the selected timeline
              </p>
            </div>
            <div className="digexa-reports-chart-metric-selector">
              <button
                type="button"
                className={`digexa-reports-chart-metric-btn ${
                  metric === 'revenue' ? 'digexa-reports-chart-metric-btn--active' : ''
                }`}
                onClick={() => setMetric('revenue')}
              >
                Revenue
              </button>
              <button
                type="button"
                className={`digexa-reports-chart-metric-btn ${
                  metric === 'transactions' ? 'digexa-reports-chart-metric-btn--active' : ''
                }`}
                onClick={() => setMetric('transactions')}
              >
                Transactions
              </button>
              <button
                type="button"
                className={`digexa-reports-chart-metric-btn ${
                  metric === 'items' ? 'digexa-reports-chart-metric-btn--active' : ''
                }`}
                onClick={() => setMetric('items')}
              >
                Units Sold
              </button>
            </div>
          </div>

          {peakDay && peakDay.value > 0 && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.75rem',
                color: '#065f46',
                background: '#ecfdf5',
                padding: '0.3rem 0.65rem',
                borderRadius: '8px',
                width: 'fit-content',
              }}
            >
              <Sparkles size={14} />
              <span>
                Peak: <strong>{peakDay.date}</strong> with{' '}
                <strong>
                  {metric === 'revenue' ? formatLKR(peakDay.value) : peakDay.value.toLocaleString()}
                </strong>
              </span>
            </div>
          )}

          <div className="digexa-reports-chart-wrap">
            {dailyList.length === 0 ? (
              <div
                style={{
                  height: '240px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#94a3b8',
                  fontSize: '0.875rem',
                }}
              >
                No sales recorded in this date range.
              </div>
            ) : (
              <svg
                ref={svgRef}
                viewBox={`0 0 ${width} ${height}`}
                style={{ width: '100%', height: 'auto', display: 'block' }}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <defs>
                  <linearGradient id="reportsAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Y Gridlines and Labels */}
                {yTicks.map((t, idx) => (
                  <g key={idx}>
                    <line
                      x1={padding.left}
                      y1={t.y}
                      x2={width - padding.right}
                      y2={t.y}
                      stroke="#f1f5f9"
                      strokeWidth="1"
                    />
                    <text
                      x={padding.left - 10}
                      y={t.y + 4}
                      fill="#94a3b8"
                      fontSize="10"
                      textAnchor="end"
                      fontFamily="sans-serif"
                    >
                      {metric === 'revenue' ? formatLKR(t.val) : Math.round(t.val).toString()}
                    </text>
                  </g>
                ))}

                {/* Area and Line */}
                {areaD && <path d={areaD} fill="url(#reportsAreaGrad)" />}
                {pathD && (
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Interactive Points & X-Labels */}
                {points.map((pt, idx) => {
                  const isHovered = hoveredIndex === idx
                  const showLabel =
                    points.length <= 10 ||
                    idx === 0 ||
                    idx === points.length - 1 ||
                    idx % Math.ceil(points.length / 7) === 0

                  return (
                    <g key={idx}>
                      {showLabel && (
                        <text
                          x={pt.x}
                          y={padding.top + chartHeight + 20}
                          fill="#64748b"
                          fontSize="10"
                          textAnchor="middle"
                          fontFamily="sans-serif"
                        >
                          {pt.raw.date.slice(5)}
                        </text>
                      )}

                      {/* Transparent Hover Hitbox */}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="14"
                        fill="transparent"
                        cursor="pointer"
                        onMouseEnter={() => setHoveredIndex(idx)}
                      />

                      {/* Visible Point */}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 6 : 3.5}
                        fill={isHovered ? '#059669' : '#10b981'}
                        stroke="#ffffff"
                        strokeWidth="2"
                        pointerEvents="none"
                        style={{ transition: 'all 0.15s ease' }}
                      />
                    </g>
                  )
                })}

                {/* Tooltip on Hover */}
                {hoveredIndex !== null && points[hoveredIndex] && (
                  <g
                    transform={`translate(${Math.min(
                      Math.max(points[hoveredIndex].x, 80),
                      width - 100
                    )}, ${Math.max(points[hoveredIndex].y - 45, 20)})`}
                    pointerEvents="none"
                  >
                    <rect
                      x="-70"
                      y="-16"
                      width="140"
                      height="38"
                      rx="6"
                      fill="#0f172a"
                      opacity="0.92"
                    />
                    <text
                      x="0"
                      y="-2"
                      fill="#ffffff"
                      fontSize="11"
                      fontWeight="700"
                      textAnchor="middle"
                      fontFamily="sans-serif"
                    >
                      {metric === 'revenue'
                        ? formatLKR(points[hoveredIndex].val)
                        : `${points[hoveredIndex].val.toLocaleString()} ${
                            metric === 'transactions' ? 'orders' : 'units'
                          }`}
                    </text>
                    <text
                      x="0"
                      y="14"
                      fill="#94a3b8"
                      fontSize="9.5"
                      textAnchor="middle"
                      fontFamily="sans-serif"
                    >
                      {points[hoveredIndex].raw.date}
                    </text>
                  </g>
                )}
              </svg>
            )}
          </div>
        </div>

        {/* Payment Method Breakdown */}
        <div className="digexa-reports-card">
          <div className="digexa-reports-card__header">
            <div>
              <h3 className="digexa-reports-card__title">Payment Methods</h3>
              <p className="digexa-reports-card__desc">Revenue share by tender type</p>
            </div>
          </div>

          {paymentBreakdown.length === 0 ? (
            <div
              style={{
                height: '240px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#94a3b8',
                fontSize: '0.875rem',
              }}
            >
              No payment transactions recorded.
            </div>
          ) : (
            <div className="digexa-reports-breakdown-list">
              {paymentBreakdown.map((pm, idx) => {
                const isCard = pm.paymentMethod?.toUpperCase() === 'CARD'
                return (
                  <div key={idx} className="digexa-reports-breakdown-item">
                    <div className="digexa-reports-breakdown-header">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {isCard ? (
                          <CreditCard size={16} color="#2563eb" />
                        ) : (
                          <Banknote size={16} color="#059669" />
                        )}
                        <span className="digexa-reports-breakdown-name">
                          {pm.paymentMethod || 'CASH'}
                        </span>
                      </div>
                      <span className="digexa-reports-breakdown-rev">
                        {formatLKR(pm.revenue)}
                      </span>
                    </div>

                    <div className="digexa-reports-breakdown-bar-bg">
                      <div
                        className="digexa-reports-breakdown-bar-fill"
                        style={{
                          width: `${Math.min(Math.max(pm.percentage, 0), 100)}%`,
                          background: isCard
                            ? 'linear-gradient(90deg, #3b82f6 0%, #2563eb 100%)'
                            : 'linear-gradient(90deg, #10b981 0%, #059669 100%)',
                        }}
                      />
                    </div>

                    <div className="digexa-reports-breakdown-meta">
                      <span>{pm.transactions} transactions</span>
                      <strong>{pm.percentage}% share</strong>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
