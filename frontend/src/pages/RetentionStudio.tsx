
import { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Sparkles,
  Target,
  Users,
  Wallet,
  X,
} from 'lucide-react'

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'

import {
  getRetentionSummary,
  getRetentionRecommendations,
  createRetentionAction,
  getRetentionActions,
  updateRetentionActionStatus,
  getRevenueAnalysis,
  type RetentionSummary,
  type RetentionRecommendation,
  type RetentionAction,
  type RevenueAnalysis,
} from '../services/retentionService'

import { useDataset } from '../context/DatasetContext'

const riskStyles = {
  High: 'border-red-500/20 bg-red-500/10 text-red-400',
  Medium: 'border-amber-500/20 bg-amber-500/10 text-amber-400',
  Low: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400',
}

function formatCurrency(value: number) {
  return `$${value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
}: {
  title: string
  value: string
  subtitle: string
  icon: typeof Users
  color: string
}) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <div className={`rounded-lg bg-white/[0.04] p-2 ${color}`}>
          <Icon size={19} />
        </div>
      </div>

      <p className="mt-4 text-3xl font-semibold text-white">{value}</p>
      <p className="mt-2 text-xs text-slate-500">{subtitle}</p>
    </div>
  )
}

function RetentionStudio() {
  const { activeDatasetId } = useDataset()

  const [summary, setSummary] = useState<RetentionSummary | null>(null)
  const [recommendations, setRecommendations] = useState<
    RetentionRecommendation[]
  >([])
  const [actions, setActions] = useState<RetentionAction[]>([])
  const [revenue, setRevenue] = useState<RevenueAnalysis | null>(null)

  const [riskLevel, setRiskLevel] = useState('High')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState<number | null>(null)
  const [updatingId, setUpdatingId] = useState<number | null>(null)
  const [notice, setNotice] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const [
        summaryData,
        recommendationData,
        actionData,
        revenueData,
      ] = await Promise.all([
        getRetentionSummary(activeDatasetId),
        getRetentionRecommendations(activeDatasetId, riskLevel, 1, 20),
        getRetentionActions(activeDatasetId, undefined, 1, 20),
        getRevenueAnalysis(activeDatasetId),
      ])

      setSummary(summaryData)
      setRecommendations(recommendationData.recommendations)
      setActions(actionData.actions)
      setRevenue(revenueData)
    } catch (err) {
      console.error('Retention Studio loading error:', err)

      setError(
        'Unable to load Retention Studio data. Check your backend connection.'
      )
    } finally {
      setLoading(false)
    }
  }, [riskLevel, activeDatasetId])

  useEffect(() => {
    setSummary(null)
    setRecommendations([])
    setActions([])
    setRevenue(null)
    setSearch('')
    setNotice('')
  }, [activeDatasetId])

  useEffect(() => {
    loadData()
  }, [loadData])

  const saveRecommendation = async (
    item: RetentionRecommendation
  ) => {
    setSavingId(item.customer_id)
    setNotice('')

    try {
      await createRetentionAction({
        customer_id: item.customer_id,
        prediction_id: item.prediction_id,
        action_type: item.action_type,
        recommendation: item.recommendation,
        estimated_cost: null,
      })

      setNotice(`Retention action saved for ${item.external_id}.`)
      await loadData()
    } catch (err) {
      console.error('Save action error:', err)
      setNotice('Unable to save this retention action.')
    } finally {
      setSavingId(null)
    }
  }

  const updateStatus = async (
    actionId: number,
    status: string
  ) => {
    setUpdatingId(actionId)
    setNotice('')

    try {
      await updateRetentionActionStatus(actionId, status)
      setNotice(`Action #${actionId} updated to ${status}.`)
      await loadData()
    } catch (err) {
      console.error('Update action error:', err)
      setNotice('Unable to update the action status.')
    } finally {
      setUpdatingId(null)
    }
  }

  const filteredRecommendations = recommendations.filter((item) => {
    const term = search.toLowerCase()

    return (
      item.external_id.toLowerCase().includes(term) ||
      item.action_type.toLowerCase().includes(term)
    )
  })

  const revenueChartData = [
    {
      risk: 'High Risk',
      revenue: revenue?.risk_analysis.High.monthly_revenue ?? 0,
    },
    {
      risk: 'Medium Risk',
      revenue: revenue?.risk_analysis.Medium.monthly_revenue ?? 0,
    },
    {
      risk: 'Low Risk',
      revenue: revenue?.risk_analysis.Low.monthly_revenue ?? 0,
    },
  ]

  if (loading && !summary) {
    return (
      <div className="flex min-h-[350px] items-center justify-center text-slate-400">
        <RefreshCw className="mr-3 animate-spin" size={19} />
        Loading Retention Studio...
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2 text-indigo-400">
            <Sparkles size={17} />
            <span className="text-xs font-semibold uppercase tracking-widest">
              Customer Retention
            </span>
          </div>

          <h1 className="mt-2 text-3xl font-semibold text-white">
            Retention Studio
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Turn churn intelligence into actionable retention strategies.
          </p>

          <p className="mt-2 text-xs text-indigo-400">
            Currently viewing Dataset #{activeDatasetId}
          </p>
        </div>

        <button
          onClick={loadData}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-slate-300 hover:bg-white/[0.08] disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Success / Status Notice */}
      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-indigo-500/20 bg-indigo-500/10 p-4 text-sm text-indigo-300">
          {notice}
          <button
            onClick={() => setNotice('')}
            aria-label="Dismiss"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Retention Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="High-Risk Customers"
          value={(summary?.high_risk_customers ?? 0).toLocaleString()}
          subtitle="Customers requiring attention"
          icon={AlertTriangle}
          color="text-red-400"
        />

        <MetricCard
          title="Total Actions"
          value={(summary?.total_actions ?? 0).toLocaleString()}
          subtitle="Saved retention actions"
          icon={Target}
          color="text-indigo-400"
        />

        <MetricCard
          title="Accepted Actions"
          value={(summary?.accepted_actions ?? 0).toLocaleString()}
          subtitle="Actions accepted for follow-up"
          icon={CheckCircle2}
          color="text-emerald-400"
        />

        <MetricCard
          title="Completed Actions"
          value={(summary?.completed_actions ?? 0).toLocaleString()}
          subtitle="Actions marked completed"
          icon={Activity}
          color="text-sky-400"
        />
      </div>

      {/* Retention Recommendations */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Retention Recommendations
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Rule-based suggestions using customer attributes and churn risk.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(['High', 'Medium', 'Low'] as const).map((risk) => (
              <button
                key={risk}
                onClick={() => setRiskLevel(risk)}
                className={`rounded-lg border px-4 py-2 text-xs font-medium transition ${
                  riskLevel === risk
                    ? riskStyles[risk]
                    : 'border-white/[0.07] bg-[#0D121D] text-slate-400 hover:text-white'
                }`}
              >
                {risk} Risk
              </button>
            ))}
          </div>
        </div>

        {/* Search */}
        <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-[#0D121D] px-4 py-3">
          <Search size={17} className="text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer ID or recommendation..."
            className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-600"
          />
        </div>

        {/* Recommendations Table */}
        <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#0D121D]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="border-b border-white/[0.07] bg-white/[0.02] text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-4">Customer</th>
                  <th className="px-5 py-4">Churn Probability</th>
                  <th className="px-5 py-4">Contract</th>
                  <th className="px-5 py-4">Suggested Strategy</th>
                  <th className="px-5 py-4">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-white/[0.05]">
                {filteredRecommendations.map((item) => (
                  <tr
                    key={item.customer_id}
                    className="hover:bg-white/[0.02]"
                  >
                    <td className="px-5 py-4">
                      <p className="font-medium text-white">
                        {item.external_id}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {item.tenure_months} months tenure
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <span className="font-semibold text-red-400">
                        {item.churn_probability.toFixed(2)}%
                      </span>
                    </td>

                    <td className="px-5 py-4 text-slate-300">
                      {item.contract_type}
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-medium text-indigo-300">
                        {item.action_type}
                      </p>
                      <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">
                        {item.recommendation}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <button
                        onClick={() => saveRecommendation(item)}
                        disabled={savingId === item.customer_id}
                        className="rounded-lg bg-indigo-500/15 px-3 py-2 text-xs font-medium text-indigo-300 hover:bg-indigo-500/25 disabled:opacity-50"
                      >
                        {savingId === item.customer_id
                          ? 'Saving...'
                          : 'Save Action'}
                      </button>
                    </td>
                  </tr>
                ))}

                {filteredRecommendations.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      No matching recommendations found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          Showing up to 20 recommendations on this page.
        </p>
      </section>

      {/* Retention Action Management */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Retention Action Management
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Track and update actions saved to your database.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#0D121D]">
          {actions.length === 0 ? (
            <div className="px-5 py-12 text-center text-sm text-slate-500">
              <Clock className="mx-auto mb-3" size={24} />
              No retention actions have been created yet.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {actions.map((action) => (
                <div
                  key={action.id}
                  className="flex flex-col justify-between gap-4 p-5 md:flex-row md:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-white">
                        {action.external_id}
                      </span>

                      <span className="rounded-full border border-indigo-500/20 bg-indigo-500/10 px-2.5 py-1 text-xs text-indigo-300">
                        {action.action_type}
                      </span>

                      <span className="text-xs text-slate-500">
                        #{action.id}
                      </span>
                    </div>

                    <p className="mt-2 max-w-2xl text-xs leading-5 text-slate-400">
                      {action.recommendation}
                    </p>

                    <p className="mt-2 text-xs text-slate-600">
                      {new Date(action.created_at).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs capitalize text-slate-400">
                      {action.status.replace('_', ' ')}
                    </span>

                    <select
                      value={action.status}
                      disabled={updatingId === action.id}
                      onChange={(e) =>
                        updateStatus(action.id, e.target.value)
                      }
                      className="rounded-lg border border-white/10 bg-[#151C2A] px-3 py-2 text-xs text-white outline-none"
                    >
                      <option value="proposed">Proposed</option>
                      <option value="accepted">Accepted</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Revenue at Risk Analysis */}
      <section className="space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <Wallet size={19} className="text-emerald-400" />
            <h2 className="text-lg font-semibold text-white">
              Revenue at Risk Analysis
            </h2>
          </div>

          <p className="mt-1 text-sm text-slate-500">
            Understand the monthly revenue exposure associated with customer churn risk.
          </p>
        </div>

        {/* Revenue Metric Cards */}
        <div className="grid gap-4 md:grid-cols-2">
          <MetricCard
            title="Total Monthly Revenue"
            value={formatCurrency(revenue?.total_monthly_revenue ?? 0)}
            subtitle="Monthly charges across all customers"
            icon={Wallet}
            color="text-emerald-400"
          />

          <MetricCard
            title="Monthly Revenue at Risk"
            value={formatCurrency(revenue?.monthly_revenue_at_risk ?? 0)}
            subtitle="Monthly charges from high-risk customers"
            icon={AlertTriangle}
            color="text-red-400"
          />
        </div>

        {/* Revenue Chart */}
        <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
          <div className="mb-6">
            <h3 className="font-medium text-white">
              Revenue by Risk Category
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Monthly revenue contribution of each customer risk group (USD).
            </p>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={revenueChartData}
                margin={{
                  top: 10,
                  right: 20,
                  left: 10,
                  bottom: 5,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#263244"
                  vertical={false}
                />

                <XAxis
                  dataKey="risk"
                  stroke="#94A3B8"
                  tickLine={false}
                  axisLine={false}
                />

                <YAxis
                  stroke="#94A3B8"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) =>
                    `$${(Number(value) / 1000).toFixed(0)}k`
                  }
                />

                <Tooltip
                  formatter={(value) => [
                    formatCurrency(Number(value)),
                    'Monthly Revenue',
                  ]}
                  contentStyle={{
                    backgroundColor: '#151C2A',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#fff',
                  }}
                />

                <Bar
                  dataKey="revenue"
                  fill="#818CF8"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Risk Category Breakdown */}
        <div className="grid gap-4 md:grid-cols-3">
          {(['High', 'Medium', 'Low'] as const).map((risk) => {
            const item = revenue?.risk_analysis[risk]

            const styles = {
              High: 'text-red-400',
              Medium: 'text-amber-400',
              Low: 'text-emerald-400',
            }

            return (
              <div
                key={risk}
                className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5"
              >
                <p className="text-sm text-slate-400">
                  {risk} Risk
                </p>

                <p className={`mt-3 text-2xl font-semibold ${styles[risk]}`}>
                  {formatCurrency(item?.monthly_revenue ?? 0)}
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  {(item?.customer_count ?? 0).toLocaleString()} customers
                </p>
              </div>
            )
          })}
        </div>

        <p className="text-xs leading-5 text-slate-500">
          Revenue at risk represents the monthly charges associated with
          high-risk customers. It is an exposure estimate, not a prediction
          of guaranteed revenue loss or recoverable revenue.
        </p>
      </section>

      {/* Retention Intelligence */}
      <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
        <div className="flex items-center gap-3">
          <Users size={19} className="text-indigo-400" />
          <h3 className="font-medium text-white">
            Retention Intelligence
          </h3>
        </div>

        <p className="mt-3 text-sm leading-6 text-slate-400">
          Recommendations are based on available telecom customer attributes.
          They are suggestions, not guaranteed churn-prevention outcomes.
        </p>
      </section>
    </div>
  )
}

export default RetentionStudio
