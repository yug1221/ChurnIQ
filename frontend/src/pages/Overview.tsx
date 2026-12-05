
import { useCallback, useEffect, useState } from 'react'
import {
  Users,
  Activity,
  BarChart3,
  BrainCircuit,
  RefreshCw,
  AlertCircle,
} from 'lucide-react'

import MetricCard from '../components/dashboard/MetricCard'
import IntelligencePanel from '../components/dashboard/IntelligencePanel'

import {
  getAnalytics,
  type AnalyticsResponse,
} from '../services/analyticsService'

import {
  getPredictionSummary,
  type PredictionSummary,
} from '../services/predictionService'

import {
  getRevenueAnalysis,
  type RevenueAnalysis,
} from '../services/retentionService'

import { useDataset } from '../context/DatasetContext'

const SAVED_MODEL_METRICS = {
  rocAuc: 0.8349,
  precision: 0.4992,
  recall: 0.8021,
  f1Score: 0.6154,
}

function formatNumber(value: number) {
  return value.toLocaleString('en-IN')
}

function formatCurrency(value: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 0,
    }).format(value)
  } catch {
    return `${currency || ''} ${value.toLocaleString('en-IN')}`.trim()
  }
}

function Overview() {
  const { activeDatasetId } = useDataset()

  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null)
  const [predictionSummary, setPredictionSummary] =
    useState<PredictionSummary | null>(null)
  const [revenueAnalysis, setRevenueAnalysis] =
    useState<RevenueAnalysis | null>(null)

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [errors, setErrors] = useState<string[]>([])

  const loadOverview = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }

    setErrors([])

    const results = await Promise.allSettled([
      getAnalytics(activeDatasetId),
      getPredictionSummary(activeDatasetId),
      getRevenueAnalysis(activeDatasetId),
    ])

    const nextErrors: string[] = []

    if (results[0].status === 'fulfilled') {
      setAnalytics(results[0].value)
    } else {
      setAnalytics(null)
      nextErrors.push('Customer analytics could not be loaded.')
    }

    if (results[1].status === 'fulfilled') {
      setPredictionSummary(results[1].value)
    } else {
      setPredictionSummary(null)
      nextErrors.push(
        'Prediction summary is unavailable. Generate predictions if they have not been run yet.',
      )
    }

    if (results[2].status === 'fulfilled') {
      setRevenueAnalysis(results[2].value)
    } else {
      setRevenueAnalysis(null)
      nextErrors.push('Revenue analysis could not be loaded.')
    }

    setErrors(nextErrors)
    setLoading(false)
    setRefreshing(false)
  }, [activeDatasetId])

  useEffect(() => {
    void loadOverview()
  }, [loadOverview])

  const totalCustomers = analytics?.overview.total_customers

  const highRiskCustomers =
    predictionSummary?.risk_distribution.High.count

  const monthlyRevenueAtRisk =
    revenueAnalysis?.monthly_revenue_at_risk

  const currency = revenueAnalysis?.currency || 'USD'

  const metrics = [
    {
      label: 'Total customers',
      icon: Users,
      value:
        totalCustomers === undefined ? '—' : formatNumber(totalCustomers),
      description: analytics
        ? `${formatNumber(analytics.overview.retained_customers)} retained customers`
        : 'Customer analytics unavailable',
    },
    {
      label: 'Customers at risk',
      icon: Activity,
      value:
        highRiskCustomers === undefined
          ? '—'
          : formatNumber(highRiskCustomers),
      description: predictionSummary
        ? `${formatNumber(predictionSummary.risk_distribution.Medium.count)} medium-risk customers`
        : 'Prediction summary unavailable',
    },
    {
      label: 'Revenue at risk',
      icon: BarChart3,
      value:
        monthlyRevenueAtRisk === undefined
          ? '—'
          : formatCurrency(monthlyRevenueAtRisk, currency),
      description: 'Estimated monthly revenue from high-risk customers',
    },
    {
      label: 'Model performance',
      icon: BrainCircuit,
      value: `${(SAVED_MODEL_METRICS.rocAuc * 100).toFixed(2)}%`,
      description: 'Saved test-set ROC-AUC',
    },
  ]

  return (
    <div>
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />

            <span className="text-[10px] font-semibold tracking-[0.16em] text-slate-500">
              CUSTOMER INTELLIGENCE PLATFORM
            </span>
          </div>

          <h2 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
            Good to see you.
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Your customer intelligence command center.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="w-fit rounded-lg border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-xs text-slate-400">
            Telecom · Dataset #{activeDatasetId}
          </span>

          <button
            type="button"
            onClick={() => void loadOverview(true)}
            disabled={loading || refreshing}
            className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-xs text-slate-300 transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={refreshing ? 'animate-spin' : ''}
            />
            Refresh data
          </button>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="mt-6 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-amber-300">
            <AlertCircle size={16} />
            Some dashboard data is unavailable
          </div>

          <ul className="mt-2 space-y-1 pl-6 text-xs text-slate-400">
            {errors.map((message) => (
              <li key={message} className="list-disc">
                {message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <MetricCard
            key={metric.label}
            label={metric.label}
            icon={metric.icon}
            value={loading ? '—' : metric.value}
            description={loading ? 'Loading live data...' : metric.description}
          />
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <IntelligencePanel
          type="chart"
          analytics={analytics}
          predictionSummary={predictionSummary}
          loading={loading}
        />

        <IntelligencePanel
          type="status"
          analyticsAvailable={Boolean(analytics)}
          predictionsAvailable={
            Boolean(predictionSummary?.total_customers_scored)
          }
          revenueAvailable={Boolean(revenueAnalysis)}
          loading={loading}
        />
      </div>

      <p className="mt-4 text-[11px] leading-5 text-slate-500">
        Revenue at risk is the monthly charges associated with high-risk
        customers. It is an exposure estimate, not a guarantee of lost or
        recoverable revenue. Model performance reflects saved test-set
        evaluation metrics, not live production performance.
      </p>
    </div>
  )
}

export default Overview
