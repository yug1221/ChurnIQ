
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react'

import {
  getDriftHistory,
  getDriftAlerts,
  acknowledgeDriftAlert,
  resolveDriftAlert,
  type DriftHistoryItem,
  type DriftAlert,
} from '../../services/driftMonitoringService'

const DATASET_ID = 1

const cardStyle =
  'rounded-xl border border-slate-800 bg-slate-900/70 p-5'

const buttonStyle =
  'rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50'

function formatDate(value: string | null | undefined) {
  if (!value) return 'Not yet'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'Unavailable'

  return date.toLocaleString()
}

function SeverityBadge({ severity }: { severity: string }) {
  const styles: Record<string, string> = {
    High: 'bg-red-500/10 text-red-400 border-red-500/20',
    Moderate: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    Low: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  }

  return (
    <span
      className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
        styles[severity] || 'border-slate-700 text-slate-400'
      }`}
    >
      {severity}
    </span>
  )
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    Active: 'bg-red-500/10 text-red-400',
    Acknowledged: 'bg-amber-500/10 text-amber-400',
    Resolved: 'bg-emerald-500/10 text-emerald-400',
  }

  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
        styles[status] || 'bg-slate-800 text-slate-400'
      }`}
    >
      {status}
    </span>
  )
}

function SummaryCard({
  label,
  value,
  description,
  valueColor,
}: {
  label: string
  value: number | string
  description: string
  valueColor: string
}) {
  return (
    <div className={cardStyle}>
      <p className="text-sm text-slate-400">{label}</p>
      <p className={`mt-2 text-3xl font-semibold ${valueColor}`}>
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
  )
}


function FeatureDriftBreakdown({
  features,
}: {
  features: DriftHistoryItem['features']
}) {
  const sortedFeatures = [...features].sort((a, b) => b.psi - a.psi)
  const maxPsi = Math.max(...sortedFeatures.map((feature) => feature.psi), 0)

  function barColor(level: string) {
    if (level === 'High') return 'bg-red-400'
    if (level === 'Moderate') return 'bg-amber-400'
    if (level === 'Low') return 'bg-emerald-400'
    return 'bg-slate-500'
  }

  return (
    <div className="mb-5 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-indigo-400" />
            <h4 className="text-sm font-semibold text-white">
              Feature Drift Breakdown
            </h4>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            PSI scores for each feature, sorted from highest to lowest.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Low &lt; 0.10
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            Moderate 0.10–0.20
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-red-400" />
            High ≥ 0.20
          </span>
        </div>
      </div>

      {sortedFeatures.length === 0 ? (
        <p className="mt-5 text-sm text-slate-400">
          No feature-level drift results are available for this analysis.
        </p>
      ) : (
        <div className="mt-5 space-y-4">
          {sortedFeatures.map((feature) => {
            const width =
              maxPsi > 0 ? Math.max((feature.psi / maxPsi) * 100, 0.5) : 0

            return (
              <div key={feature.feature} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-200">
                      {feature.feature}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {feature.feature_type || 'Feature'}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-slate-300">
                      {feature.psi.toFixed(6)}
                    </span>
                    <SeverityBadge severity={feature.drift_level} />
                  </div>
                </div>

                <div
                  className="h-2.5 overflow-hidden rounded-full bg-slate-800"
                  role="img"
                  aria-label={`${feature.feature}: PSI ${feature.psi.toFixed(6)}, ${feature.drift_level} drift`}
                >
                  <div
                    className={`h-full rounded-full ${barColor(feature.drift_level)}`}
                    style={{ width: `${width}%` }}
                  />
                </div>

                <div className="flex flex-wrap justify-between gap-2 text-[10px] text-slate-500">
                  <span>
                    Reference: {(feature.reference_records?.toLocaleString() ?? '—')} rows
                  </span>
                  <span>
                    Incoming: {(feature.incoming_records?.toLocaleString() ?? '—')} rows
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <p className="mt-4 border-t border-slate-800 pt-3 text-[11px] leading-relaxed text-slate-500">
        Bar lengths show each feature's PSI relative to the highest PSI in this
        analysis. Severity labels use the PSI thresholds shown above.
      </p>
    </div>
  )
}

export default function DriftMonitoringCenter() {
  const [alerts, setAlerts] = useState<DriftAlert[]>([])
  const [history, setHistory] = useState<DriftHistoryItem[]>([])
  const [totalAlerts, setTotalAlerts] = useState(0)
  const [totalAnalyses, setTotalAnalyses] = useState(0)

  const [statusFilter, setStatusFilter] = useState('All')
  const [severityFilter, setSeverityFilter] = useState('All')
  const [expandedAnalysisId, setExpandedAnalysisId] =
    useState<number | null>(null)

  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<number | null>(null)
  const [error, setError] = useState('')

  const loadMonitoringData = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const [alertData, historyData] = await Promise.all([
        getDriftAlerts(DATASET_ID, {
          page: 1,
          pageSize: 100,
        }),
        getDriftHistory(DATASET_ID, 1, 10),
      ])

      setAlerts(alertData.alerts)
      setTotalAlerts(alertData.total_alerts)
      setHistory(historyData.history)
      setTotalAnalyses(historyData.total_analyses)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load drift monitoring data.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadMonitoringData()
  }, [loadMonitoringData])

  async function handleAlertAction(
    alertId: number,
    action: 'acknowledge' | 'resolve',
  ) {
    try {
      setActionLoading(alertId)
      setError('')

      if (action === 'acknowledge') {
        await acknowledgeDriftAlert(alertId)
      } else {
        await resolveDriftAlert(alertId)
      }

      await loadMonitoringData()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update the alert.',
      )
    } finally {
      setActionLoading(null)
    }
  }

  // Counts always use the complete alert list, not the filtered list.
  const activeCount = alerts.filter(
    (item) => item.status === 'Active',
  ).length

  const acknowledgedCount = alerts.filter(
    (item) => item.status === 'Acknowledged',
  ).length

  const resolvedCount = alerts.filter(
    (item) => item.status === 'Resolved',
  ).length

  // Filters only affect the alert list.
  const visibleAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      const matchesStatus =
        statusFilter === 'All' || alert.status === statusFilter

      const matchesSeverity =
        severityFilter === 'All' || alert.severity === severityFilter

      return matchesStatus && matchesSeverity
    })
  }, [alerts, statusFilter, severityFilter])

  function toggleAnalysis(analysisId: number) {
    setExpandedAnalysisId((current) =>
      current === analysisId ? null : analysisId,
    )
  }

  return (
    <section className="mt-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-indigo-400" />
            <h2 className="text-xl font-semibold text-white">
              Drift Monitoring Center
            </h2>
          </div>

          <p className="mt-1 text-sm text-slate-400">
            Dataset #{DATASET_ID} · Analysis history and actionable drift alerts
          </p>
        </div>

        <button
          onClick={loadMonitoringData}
          disabled={loading}
          className={buttonStyle}
        >
          <span className="flex items-center gap-2">
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                loading ? 'animate-spin' : ''
              }`}
            />
            Refresh
          </span>
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total Analyses"
          value={loading ? '—' : totalAnalyses}
          description="Saved analysis records"
          valueColor="text-white"
        />

        <SummaryCard
          label="Active Alerts"
          value={loading ? '—' : activeCount}
          description="Require attention"
          valueColor="text-red-400"
        />

        <SummaryCard
          label="Acknowledged"
          value={loading ? '—' : acknowledgedCount}
          description="Reviewed alerts"
          valueColor="text-amber-400"
        />

        <SummaryCard
          label="Resolved"
          value={loading ? '—' : resolvedCount}
          description="Completed alert actions"
          valueColor="text-emerald-400"
        />
      </div>

      {/* Alerts */}
      <div className={cardStyle}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-white">Drift Alerts</h3>
            <p className="mt-1 text-xs text-slate-400">
              Showing {visibleAlerts.length} of {totalAlerts} alerts
              {totalAlerts > alerts.length
                ? ' · First 100 loaded'
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
            >
              <option value="All">All statuses</option>
              <option value="Active">Active</option>
              <option value="Acknowledged">Acknowledged</option>
              <option value="Resolved">Resolved</option>
            </select>

            <select
              value={severityFilter}
              onChange={(event) => setSeverityFilter(event.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
            >
              <option value="All">All severities</option>
              <option value="High">High</option>
              <option value="Moderate">Moderate</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-400">
            Loading alerts...
          </p>
        ) : visibleAlerts.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No alerts match the selected filters.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {visibleAlerts.map((alert) => (
              <div
                key={alert.id}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 transition hover:border-slate-700"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-medium text-white">
                        {alert.feature_name}
                      </h4>

                      <SeverityBadge severity={alert.severity} />
                      <StatusBadge status={alert.status} />
                    </div>

                    <p className="mt-2 text-sm leading-relaxed text-slate-400">
                      {alert.message}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                      <span>
                        PSI:{' '}
                        {alert.feature_name === 'Overall Dataset'
                          ? '—'
                          : alert.psi_score.toFixed(4)}
                      </span>

                      <span>Analysis #{alert.analysis_id}</span>

                      <span>
                        Created: {formatDate(alert.created_at)}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {alert.status === 'Active' && (
                      <button
                        onClick={() =>
                          handleAlertAction(alert.id, 'acknowledge')
                        }
                        disabled={actionLoading === alert.id}
                        className={buttonStyle}
                      >
                        {actionLoading === alert.id
                          ? 'Updating...'
                          : 'Acknowledge'}
                      </button>
                    )}

                    {alert.status === 'Acknowledged' && (
                      <button
                        onClick={() =>
                          handleAlertAction(alert.id, 'resolve')
                        }
                        disabled={actionLoading === alert.id}
                        className={buttonStyle}
                      >
                        {actionLoading === alert.id
                          ? 'Updating...'
                          : 'Resolve'}
                      </button>
                    )}

                    {alert.status === 'Resolved' && (
                      <span className="flex items-center gap-1 text-xs text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        Completed
                      </span>
                    )}
                  </div>
                </div>

                {/* Alert lifecycle timestamps */}
                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-800 pt-3 sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-slate-500">
                      Created
                    </p>
                    <p className="mt-1 text-xs text-slate-300">
                      {formatDate(alert.created_at)}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-slate-500">
                      Acknowledged
                    </p>
                    <p className="mt-1 text-xs text-slate-300">
                      {formatDate(alert.acknowledged_at)}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-slate-500">
                      Resolved
                    </p>
                    <p className="mt-1 text-xs text-slate-300">
                      {formatDate(alert.resolved_at)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Analysis history */}
      <div className={cardStyle}>
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-indigo-400" />
          <h3 className="font-semibold text-white">Analysis History</h3>
        </div>

        <p className="mt-1 text-xs text-slate-400">
          Expand an analysis to inspect feature-level PSI scores and drift results.
        </p>

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-400">
            Loading analysis history...
          </p>
        ) : history.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No drift analyses have been recorded yet.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {history.map((item) => {
              const isExpanded =
                expandedAnalysisId === item.analysis_id

              return (
                <div
                  key={item.analysis_id}
                  className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/50"
                >
                  <button
                    type="button"
                    onClick={() => toggleAnalysis(item.analysis_id)}
                    aria-expanded={isExpanded}
                    className="flex w-full flex-wrap items-center justify-between gap-4 p-4 text-left transition hover:bg-slate-900/70"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">
                        {item.incoming_filename}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Analysis #{item.analysis_id} ·{' '}
                        {formatDate(item.created_at)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <SeverityBadge
                        severity={item.overall_drift_level}
                      />

                      <span className="text-xs text-slate-400">
                        {item.incoming_records.toLocaleString()} rows
                      </span>

                      <span className="text-xs text-slate-400">
                        {item.features_analyzed} features
                      </span>

                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-slate-800 p-4">
                      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="rounded-lg bg-slate-900 p-3">
                          <p className="text-xs text-slate-500">Reference rows</p>
                          <p className="mt-1 font-semibold text-white">
                            {item.reference_records.toLocaleString()}
                          </p>
                        </div>

                        <div className="rounded-lg bg-slate-900 p-3">
                          <p className="text-xs text-slate-500">Incoming rows</p>
                          <p className="mt-1 font-semibold text-white">
                            {item.incoming_records.toLocaleString()}
                          </p>
                        </div>

                        <div className="rounded-lg bg-slate-900 p-3">
                          <p className="text-xs text-slate-500">Low drift</p>
                          <p className="mt-1 font-semibold text-emerald-400">
                            {item.drift_summary.low}
                          </p>
                        </div>

                        <div className="rounded-lg bg-slate-900 p-3">
                          <p className="text-xs text-slate-500">High drift</p>
                          <p className="mt-1 font-semibold text-red-400">
                            {item.drift_summary.high}
                          </p>
                        </div>
                      </div>

                      <FeatureDriftBreakdown features={item.features} />

                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[550px] text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-800 text-xs text-slate-500">
                              <th className="pb-3 pr-4 font-medium">Feature</th>
                              <th className="pb-3 pr-4 font-medium">Type</th>
                              <th className="pb-3 pr-4 font-medium">PSI Score</th>
                              <th className="pb-3 font-medium">Drift Level</th>
                            </tr>
                          </thead>

                          <tbody>
                            {item.features.map((feature) => (
                              <tr
                                key={feature.feature}
                                className="border-b border-slate-800/60 last:border-0"
                              >
                                <td className="py-3 pr-4 text-slate-200">
                                  {feature.feature}
                                </td>

                                <td className="py-3 pr-4 text-xs text-slate-400">
                                  {feature.feature_type || '—'}
                                </td>

                                <td className="py-3 pr-4 font-mono text-xs text-slate-300">
                                  {feature.psi.toFixed(6)}
                                </td>

                                <td className="py-3">
                                  <SeverityBadge
                                    severity={feature.drift_level}
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <p className="mt-3 text-xs text-slate-500">
                        Method: {item.method}
                      </p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Information notice */}
      <div className="flex items-start gap-3 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-indigo-400" />

        <div>
          <p className="text-sm font-medium text-slate-200">
            Monitoring information
          </p>

          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Drift analyses and alerts are recorded when you upload and analyze
            an incoming dataset. This is currently user-triggered monitoring,
            not continuous background monitoring. PSI measures changes in
            feature distributions; it does not by itself prove model
            performance degradation.
          </p>
        </div>
      </div>
    </section>
  )
}
