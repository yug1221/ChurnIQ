
import { useEffect, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  TrendingUp,
} from 'lucide-react'

import {
  getPredictions,
  getPredictionSummary,
  type CustomerPrediction,
  type PredictionResponse,
  type PredictionSummary,
} from '../services/predictionService'

import { useDataset } from '../context/DatasetContext'

const riskStyles = {
  High: {
    badge: 'border-red-500/20 bg-red-500/10 text-red-400',
    dot: 'bg-red-400',
    bar: 'bg-red-400',
  },
  Medium: {
    badge: 'border-amber-500/20 bg-amber-500/10 text-amber-400',
    dot: 'bg-amber-400',
    bar: 'bg-amber-400',
  },
  Low: {
    badge: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400',
    dot: 'bg-emerald-400',
    bar: 'bg-emerald-400',
  },
}

function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor,
}: {
  title: string
  value: string
  subtitle: string
  icon: typeof Users
  iconColor: string
}) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>

        <div className={`rounded-lg bg-white/[0.04] p-2 ${iconColor}`}>
          <Icon size={19} />
        </div>
      </div>

      <p className="mt-4 text-3xl font-semibold tracking-tight text-white">
        {value}
      </p>

      <p className="mt-2 text-xs text-slate-500">{subtitle}</p>
    </div>
  )
}

function RiskBadge({
  risk,
}: {
  risk: CustomerPrediction['risk_level']
}) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${riskStyles[risk].badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${riskStyles[risk].dot}`} />
      {risk} Risk
    </span>
  )
}

function ChurnPredictions() {
  const { activeDatasetId } = useDataset()

  const [summary, setSummary] = useState<PredictionSummary | null>(null)
  const [data, setData] = useState<PredictionResponse | null>(null)

  const [summaryLoading, setSummaryLoading] = useState(true)
  const [tableLoading, setTableLoading] = useState(true)

  const [summaryError, setSummaryError] = useState('')
  const [tableError, setTableError] = useState('')

  const [search, setSearch] = useState('')
  const [riskFilter, setRiskFilter] = useState('All')
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)

  const pageSize = 20

  // Reset pagination and filters when the active dataset changes.
  useEffect(() => {
    setPage(1)
    setSearch('')
    setRiskFilter('All')
    setSummary(null)
    setData(null)
    setSummaryError('')
    setTableError('')
  }, [activeDatasetId])

  // Fetch prediction summary for the active dataset.
  useEffect(() => {
    let active = true

    const fetchSummary = async () => {
      try {
        setSummaryLoading(true)
        setSummaryError('')
        setSummary(null)

        const response = await getPredictionSummary(activeDatasetId)

        if (active) {
          setSummary(response)
        }
      } catch (error) {
        console.error('Failed to fetch prediction summary:', error)

        if (active) {
          setSummaryError(
            'Unable to load prediction summary. Check whether predictions have been generated for this dataset.',
          )
        }
      } finally {
        if (active) {
          setSummaryLoading(false)
        }
      }
    }

    void fetchSummary()

    return () => {
      active = false
    }
  }, [activeDatasetId, refreshKey])

  // Fetch individual predictions for the active dataset.
  useEffect(() => {
    let active = true

    const fetchPredictions = async () => {
      try {
        setTableLoading(true)
        setTableError('')
        setData(null)

        const response = await getPredictions({
          dataset_id: activeDatasetId,
          page,
          page_size: pageSize,
          risk_level: riskFilter === 'All' ? undefined : riskFilter,
          search: search.trim() || undefined,
        })

        if (active) {
          setData(response)
        }
      } catch (error) {
        console.error('Failed to fetch predictions:', error)

        if (active) {
          setTableError(
            'Unable to load customer predictions. Check whether predictions have been generated for this dataset.',
          )
        }
      } finally {
        if (active) {
          setTableLoading(false)
        }
      }
    }

    void fetchPredictions()

    return () => {
      active = false
    }
  }, [activeDatasetId, page, riskFilter, search, refreshKey])

  const handleSearch = (value: string) => {
    setSearch(value)
    setPage(1)
  }

  const handleRiskFilter = (value: string) => {
    setRiskFilter(value)
    setPage(1)
  }

  const handleRefresh = () => {
    setRefreshKey((value) => value + 1)
  }

  const formatCurrency = (value: number | null) => {
    if (value === null) return '—'

    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    }).format(value)
  }

  const predictions = data?.predictions ?? []
  const totalPredictions = data?.total_predictions ?? 0
  const totalPages = data?.total_pages ?? 1

  const highRisk = summary?.risk_distribution.High
  const mediumRisk = summary?.risk_distribution.Medium
  const lowRisk = summary?.risk_distribution.Low

  const highPercentage = summary?.risk_percentages.High ?? 0
  const mediumPercentage = summary?.risk_percentages.Medium ?? 0
  const lowPercentage = summary?.risk_percentages.Low ?? 0

  const numberFormat = (value: number | undefined) =>
    (value ?? 0).toLocaleString('en-US')

  return (
    <div className="space-y-8">

      {/* PAGE HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-violet-400">
            <BrainCircuit size={15} />
            Predictive Intelligence
          </div>

          <h1 className="text-3xl font-semibold tracking-tight text-white">
            Churn Predictions
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Identify customers at risk using machine learning predictions.
          </p>

          <p className="mt-2 text-xs text-violet-400">
            Currently viewing Dataset #{activeDatasetId}
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={summaryLoading || tableLoading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/[0.08] disabled:opacity-50"
        >
          <RefreshCw
            size={15}
            className={summaryLoading || tableLoading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </div>

      {/* LIVE METRIC CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Customers Scored"
          value={
            summaryLoading
              ? '...'
              : numberFormat(summary?.total_customers_scored)
          }
          subtitle="Latest saved customer predictions"
          icon={Users}
          iconColor="text-violet-400"
        />

        <MetricCard
          title="High Risk"
          value={summaryLoading ? '...' : numberFormat(highRisk?.count)}
          subtitle={
            summaryLoading
              ? 'Loading risk statistics'
              : `Average probability: ${highRisk?.average_probability ?? 0}%`
          }
          icon={AlertTriangle}
          iconColor="text-red-400"
        />

        <MetricCard
          title="Medium Risk"
          value={summaryLoading ? '...' : numberFormat(mediumRisk?.count)}
          subtitle={
            summaryLoading
              ? 'Loading risk statistics'
              : `Average probability: ${mediumRisk?.average_probability ?? 0}%`
          }
          icon={Activity}
          iconColor="text-amber-400"
        />

        <MetricCard
          title="Low Risk"
          value={summaryLoading ? '...' : numberFormat(lowRisk?.count)}
          subtitle={
            summaryLoading
              ? 'Loading risk statistics'
              : `Average probability: ${lowRisk?.average_probability ?? 0}%`
          }
          icon={ShieldCheck}
          iconColor="text-emerald-400"
        />
      </div>

      {/* PREDICTED CHURN SUMMARY */}
      <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-red-500/10 p-3 text-red-400">
            <TrendingUp size={21} />
          </div>

          <div>
            <p className="text-sm text-slate-400">
              Predicted Churn Customers
            </p>

            <p className="mt-1 text-2xl font-semibold text-white">
              {summaryLoading
                ? '...'
                : numberFormat(summary?.predicted_churn_customers)}
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs text-slate-500">
          Customers with a predicted churn probability of 50% or higher.
        </p>
      </section>

      {/* LIVE RISK DISTRIBUTION */}
      <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
        <div className="mb-5">
          <h2 className="font-semibold text-white">
            Customer Risk Distribution
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Calculated from the latest saved predictions in PostgreSQL.
          </p>
        </div>

        {summaryError ? (
          <p className="py-8 text-center text-sm text-red-400">
            {summaryError}
          </p>
        ) : summaryLoading ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Loading risk distribution...
          </p>
        ) : (
          <>
            <div className="flex h-3 overflow-hidden rounded-full bg-white/[0.05]">
              <div
                className="bg-red-400 transition-all duration-500"
                style={{ width: `${highPercentage}%` }}
              />

              <div
                className="bg-amber-400 transition-all duration-500"
                style={{ width: `${mediumPercentage}%` }}
              />

              <div
                className="bg-emerald-400 transition-all duration-500"
                style={{ width: `${lowPercentage}%` }}
              />
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div>
                <p className="text-xl font-semibold text-red-400">
                  {numberFormat(highRisk?.count)}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  High Risk
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {highPercentage.toFixed(2)}%
                </p>
              </div>

              <div>
                <p className="text-xl font-semibold text-amber-400">
                  {numberFormat(mediumRisk?.count)}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Medium Risk
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {mediumPercentage.toFixed(2)}%
                </p>
              </div>

              <div>
                <p className="text-xl font-semibold text-emerald-400">
                  {numberFormat(lowRisk?.count)}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Low Risk
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {lowPercentage.toFixed(2)}%
                </p>
              </div>
            </div>
          </>
        )}
      </section>

      {/* CUSTOMER RISK DIRECTORY */}
      <section className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#0D121D]">
        <div className="border-b border-white/[0.06] p-5">
          <h2 className="font-semibold text-white">
            Customer Risk Directory
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Search and filter individual customer churn predictions.
          </p>

          <div className="mt-5 flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />

              <input
                type="text"
                value={search}
                onChange={(event) => handleSearch(event.target.value)}
                placeholder="Search customer ID..."
                className="w-full rounded-lg border border-white/10 bg-[#080B12] py-2.5 pl-10 pr-4 text-sm text-white outline-none placeholder:text-slate-600 focus:border-violet-500/50"
              />
            </div>

            <select
              value={riskFilter}
              onChange={(event) => handleRiskFilter(event.target.value)}
              className="rounded-lg border border-white/10 bg-[#080B12] px-4 py-2.5 text-sm text-slate-300 outline-none focus:border-violet-500/50"
            >
              <option value="All">All Risk Levels</option>
              <option value="High">High Risk</option>
              <option value="Medium">Medium Risk</option>
              <option value="Low">Low Risk</option>
            </select>
          </div>
        </div>

        {/* CUSTOMER TABLE */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead className="border-b border-white/[0.06] bg-white/[0.02]">
              <tr className="text-xs font-medium uppercase tracking-wider text-slate-500">
                <th className="px-5 py-4">Customer</th>
                <th className="px-5 py-4">Tenure</th>
                <th className="px-5 py-4">Monthly Charges</th>
                <th className="px-5 py-4">Contract</th>
                <th className="px-5 py-4">Churn Probability</th>
                <th className="px-5 py-4">Risk Level</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/[0.05]">
              {tableLoading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-14 text-center text-sm text-slate-500"
                  >
                    Loading customer predictions...
                  </td>
                </tr>
              ) : tableError ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-14 text-center text-sm text-red-400"
                  >
                    {tableError}
                  </td>
                </tr>
              ) : predictions.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-14 text-center text-sm text-slate-500"
                  >
                    No customer predictions found.
                  </td>
                </tr>
              ) : (
                predictions.map((customer) => (
                  <tr
                    key={customer.prediction_id}
                    className="transition hover:bg-white/[0.025]"
                  >
                    <td className="px-5 py-4">
                      <p className="text-sm font-medium text-white">
                        {customer.external_id}
                      </p>

                      <p className="mt-1 text-xs text-slate-600">
                        Customer #{customer.customer_id}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-300">
                      {customer.tenure_months ?? '—'} months
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-300">
                      {formatCurrency(customer.monthly_charges)}
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-400">
                      {customer.contract_type ?? '—'}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/10">
                          <div
                            className={`h-full rounded-full ${riskStyles[customer.risk_level].bar}`}
                            style={{
                              width: `${customer.churn_probability}%`,
                            }}
                          />
                        </div>

                        <span className="text-sm font-medium tabular-nums text-white">
                          {customer.churn_probability.toFixed(2)}%
                        </span>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <RiskBadge risk={customer.risk_level} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        <div className="flex flex-col justify-between gap-4 border-t border-white/[0.06] px-5 py-4 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-500">
            Showing {predictions.length > 0 ? (page - 1) * pageSize + 1 : 0}
            {' '}–{' '}
            {(page - 1) * pageSize + predictions.length}
            {' '}of {totalPredictions.toLocaleString()} customers
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1 || tableLoading}
              className="rounded-lg border border-white/10 p-2 text-slate-400 transition hover:bg-white/[0.05] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronLeft size={17} />
            </button>

            <span className="text-xs tabular-nums text-slate-400">
              Page {page} of {totalPages}
            </span>

            <button
              type="button"
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              disabled={page >= totalPages || tableLoading}
              className="rounded-lg border border-white/10 p-2 text-slate-400 transition hover:bg-white/[0.05] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </section>

      {/* MODEL INFORMATION */}
      <div className="flex flex-col gap-3 rounded-xl border border-violet-500/10 bg-violet-500/[0.04] p-5 sm:flex-row sm:items-center">
        <div className="rounded-lg bg-violet-500/10 p-3 text-violet-400">
          <BrainCircuit size={22} />
        </div>

        <div>
          <p className="text-sm font-medium text-white">
            Powered by Logistic Regression
          </p>

          <p className="mt-1 text-xs leading-5 text-slate-500">
            Model version 1 · Test ROC-AUC 83.49% ·
            Predictions use customer tenure, contract and billing information.
          </p>
        </div>
      </div>
    </div>
  )
}

export default ChurnPredictions
