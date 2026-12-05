import {
  BarChart3,
  CheckCircle2,
  Database,
  BrainCircuit,
  AlertCircle,
} from 'lucide-react'

import type { AnalyticsResponse } from '../../services/analyticsService'
import type { PredictionSummary } from '../../services/predictionService'

interface IntelligencePanelProps {
  type: 'chart' | 'status'
  analytics?: AnalyticsResponse | null
  predictionSummary?: PredictionSummary | null
  analyticsAvailable?: boolean
  predictionsAvailable?: boolean
  revenueAvailable?: boolean
  loading?: boolean
}

function countWidth(value: number, max: number) {
  if (max <= 0) return '0%'
  return `${Math.max(2, (value / max) * 100)}%`
}

function IntelligencePanel({
  type,
  analytics,
  predictionSummary,
  analyticsAvailable = false,
  predictionsAvailable = false,
  revenueAvailable = false,
  loading = false,
}: IntelligencePanelProps) {
  if (type === 'chart') {
    const risk = predictionSummary?.risk_distribution
    const riskRows = [
      { label: 'High risk', value: risk?.High.count ?? 0, color: 'bg-red-400' },
      {
        label: 'Medium risk',
        value: risk?.Medium.count ?? 0,
        color: 'bg-amber-400',
      },
      { label: 'Low risk', value: risk?.Low.count ?? 0, color: 'bg-emerald-400' },
    ]
    const maxRisk = Math.max(...riskRows.map((row) => row.value), 1)

    return (
      <section className="min-h-[300px] rounded-xl border border-white/[0.07] bg-[#0D121D] p-6">
        <div>
          <h3 className="text-sm font-semibold text-white">
            Churn intelligence
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Customer churn patterns and predicted risk distribution
          </p>
        </div>

        {loading ? (
          <p className="py-16 text-center text-sm text-slate-400">
            Loading customer intelligence...
          </p>
        ) : !analytics && !predictionSummary ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <AlertCircle size={25} className="mb-3 text-slate-500" />
            <p className="text-sm text-slate-300">
              Analytics are currently unavailable
            </p>
            <p className="mt-2 max-w-xs text-xs leading-5 text-slate-500">
              Check that the backend is running and that dataset #1 is
              available.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-7">
            {predictionSummary && (
              <div>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <p className="text-xs font-medium text-slate-300">
                    Predicted customer risk
                  </p>
                  <span className="text-[11px] text-slate-500">
                    {predictionSummary.total_customers_scored.toLocaleString()} scored
                  </span>
                </div>

                <div className="space-y-4">
                  {riskRows.map((row) => (
                    <div key={row.label}>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="text-slate-400">{row.label}</span>
                        <span className="font-medium text-slate-200">
                          {row.value.toLocaleString()}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full ${row.color}`}
                          style={{ width: countWidth(row.value, maxRisk) }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {analytics && (
              <div className="border-t border-white/[0.07] pt-5">
                <p className="mb-3 text-xs font-medium text-slate-300">
                  Churn by contract
                </p>
                <div className="space-y-3">
                  {analytics.contract_analysis.map((item) => {
                    const total = item.churned + item.retained + item.unknown
                    const churnPercent =
                      total > 0 ? (item.churned / total) * 100 : 0

                    return (
                      <div key={item.contract_type}>
                        <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                          <span className="text-slate-400">
                            {item.contract_type}
                          </span>
                          <span className="text-slate-300">
                            {churnPercent.toFixed(1)}% churn
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-indigo-400"
                            style={{ width: `${churnPercent}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    )
  }

  const statuses = [
    {
      label: 'Customer dataset',
      ready: analyticsAvailable,
      detail: 'Analytics API',
      icon: Database,
    },
    {
      label: 'Prediction model',
      ready: predictionsAvailable,
      detail: 'Prediction summary',
      icon: BrainCircuit,
    },
    {
      label: 'Revenue intelligence',
      ready: revenueAvailable,
      detail: 'Revenue analysis API',
      icon: BarChart3,
    },
  ]

  return (
    <section className="min-h-[300px] rounded-xl border border-white/[0.07] bg-[#0D121D] p-6">
      <h3 className="text-sm font-semibold text-white">
        Intelligence status
      </h3>

      <p className="mt-1 text-xs text-slate-500">
        Availability of connected data services
      </p>

      <div className="mt-7 space-y-5">
        {statuses.map((item) => {
          const Icon = item.icon
          const ready = !loading && item.ready

          return (
            <div
              key={item.label}
              className="flex items-center justify-between gap-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Icon size={16} className="shrink-0 text-indigo-400" />
                <div className="min-w-0">
                  <p className="text-xs text-slate-300">{item.label}</p>
                  <p className="mt-0.5 text-[10px] text-slate-600">
                    {item.detail}
                  </p>
                </div>
              </div>

              <span
                className={`flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[10px] ${
                  loading
                    ? 'border-white/[0.08] text-slate-500'
                    : ready
                      ? 'border-emerald-400/15 bg-emerald-400/[0.05] text-emerald-400'
                      : 'border-amber-400/15 bg-amber-400/[0.05] text-amber-400'
                }`}
              >
                {loading ? (
                  'Checking'
                ) : ready ? (
                  <>
                    <CheckCircle2 size={11} />
                    Connected
                  </>
                ) : (
                  'Unavailable'
                )}
              </span>
            </div>
          )
        })}
      </div>

      <div className="mt-7 rounded-lg border border-indigo-400/10 bg-indigo-400/[0.035] p-3">
        <p className="text-[11px] leading-5 text-slate-500">
          Status reflects whether the dashboard APIs returned data during the
          latest load. It is not a continuous infrastructure health check.
        </p>
      </div>
    </section>
  )
}

export default IntelligencePanel
