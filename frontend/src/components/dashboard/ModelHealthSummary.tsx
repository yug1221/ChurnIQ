import { useEffect, useState } from 'react'
import {
  Activity,
  BrainCircuit,
  CalendarDays,
  CheckCircle2,
  Clock,
  Database,
  ShieldAlert,
} from 'lucide-react'

import {
  getDriftHistory,
  type DriftHistoryItem,
} from '../../services/driftMonitoringService'

interface ModelHealthSummaryProps {
  modelName: string
  rocAuc: number
  precision: number
  recall: number
  f1Score: number
  versionName: string
  trainingDate: string
}

function formatDate(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'Unavailable'

  return date.toLocaleString('en-IN')
}

function Metric({
  label,
  value,
  description,
}: {
  label: string
  value: string
  description: string
}) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.025] p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-2 text-xl font-bold text-white">{value}</p>
      <p className="mt-1 text-[11px] text-slate-500">{description}</p>
    </div>
  )
}

export default function ModelHealthSummary({
  modelName,
  rocAuc,
  precision,
  recall,
  f1Score,
  versionName,
  trainingDate,
}: ModelHealthSummaryProps) {
  const [latestAnalysis, setLatestAnalysis] =
    useState<DriftHistoryItem | null>(null)
  const [driftLoading, setDriftLoading] = useState(true)
  const [driftError, setDriftError] = useState('')

  useEffect(() => {
    let isMounted = true

    async function loadLatestDrift() {
      try {
        setDriftLoading(true)
        setDriftError('')

        const result = await getDriftHistory(1, 1, 1)

        if (isMounted) {
          setLatestAnalysis(result.history[0] ?? null)
        }
      } catch (error) {
        if (isMounted) {
          setDriftError(
            error instanceof Error
              ? error.message
              : 'Unable to load drift history.',
          )
        }
      } finally {
        if (isMounted) {
          setDriftLoading(false)
        }
      }
    }

    loadLatestDrift()

    return () => {
      isMounted = false
    }
  }, [])

  const driftLevel = latestAnalysis?.overall_drift_level

  const driftColor =
    driftLevel === 'High'
      ? 'text-red-400'
      : driftLevel === 'Moderate'
        ? 'text-amber-400'
        : driftLevel === 'Low'
          ? 'text-emerald-400'
          : 'text-slate-400'

  const modelStatus = driftLoading
    ? {
        label: 'Checking status',
        description: 'Loading the latest available drift analysis.',
        color: 'text-slate-300',
        badge: 'border-white/10 bg-white/[0.04]',
      }
    : driftError
      ? {
          label: 'Status unavailable',
          description: 'The latest drift analysis could not be loaded.',
          color: 'text-slate-300',
          badge: 'border-white/10 bg-white/[0.04]',
        }
      : !latestAnalysis
        ? {
            label: 'Awaiting analysis',
            description: 'Run a drift analysis to assess recent input data.',
            color: 'text-slate-300',
            badge: 'border-white/10 bg-white/[0.04]',
          }
        : driftLevel === 'High'
          ? {
              label: 'Review recommended',
              description:
                'High input drift detected. Review the incoming data and validate model performance on recent labelled data.',
              color: 'text-red-400',
              badge: 'border-red-400/20 bg-red-400/[0.06]',
            }
          : driftLevel === 'Moderate'
            ? {
                label: 'Monitor closely',
                description:
                  'Moderate input drift detected. Keep monitoring and review the affected features.',
                color: 'text-amber-400',
                badge: 'border-amber-400/20 bg-amber-400/[0.06]',
              }
            : {
                label: 'No major drift detected',
                description:
                  'The latest analysis found low input drift across the analyzed features.',
                color: 'text-emerald-400',
                badge: 'border-emerald-400/20 bg-emerald-400/[0.06]',
              }

  return (
    <section className="space-y-5 rounded-xl border border-indigo-400/15 bg-indigo-500/[0.025] p-5 md:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-indigo-400">
            <BrainCircuit size={16} />
            Intelligence Overview
          </div>

          <h3 className="mt-2 text-xl font-semibold text-white">
            Model Health Summary
          </h3>

          <p className="mt-1 text-sm text-slate-400">
            A consolidated view of model evaluation, data drift and model registration.
          </p>
        </div>

        <span className="rounded-full border border-indigo-400/20 bg-indigo-400/10 px-3 py-1.5 text-xs text-indigo-300">
          {modelName}
        </span>
      </div>

      {/* Separate evaluation status from the data-drift signal */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-emerald-400/15 bg-emerald-400/[0.035] p-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-400" />
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Model evaluation
            </p>
          </div>
          <p className="mt-2 text-sm font-semibold text-emerald-400">
            Saved test results available
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Metrics below come from the model's saved test-set evaluation.
          </p>
        </div>

        <div className={`rounded-lg border p-4 ${modelStatus.badge}`}>
          <div className="flex items-center gap-2">
            <ShieldAlert size={16} className={modelStatus.color} />
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Model status
            </p>
          </div>
          <p className={`mt-2 text-sm font-semibold ${modelStatus.color}`}>
            {modelStatus.label}
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {modelStatus.description}
          </p>
        </div>
      </div>

      {/* Performance */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Activity size={16} className="text-indigo-400" />
          <h4 className="text-sm font-semibold text-white">
            Model Evaluation
          </h4>
          <span className="text-[11px] text-slate-500">
            Saved test results
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Metric
            label="ROC-AUC"
            value={`${(rocAuc * 100).toFixed(2)}%`}
            description="Class separation"
          />
          <Metric
            label="Precision"
            value={`${(precision * 100).toFixed(2)}%`}
            description="Positive prediction accuracy"
          />
          <Metric
            label="Recall"
            value={`${(recall * 100).toFixed(2)}%`}
            description="Actual churners detected"
          />
          <Metric
            label="F1 Score"
            value={`${(f1Score * 100).toFixed(2)}%`}
            description="Precision-recall balance"
          />
        </div>
      </div>

      {/* Drift */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <ShieldAlert size={16} className="text-indigo-400" />
          <h4 className="text-sm font-semibold text-white">
            Latest Data Drift
          </h4>
        </div>

        <div className="rounded-lg border border-white/[0.07] bg-[#0D121D] p-4">
          {driftLoading ? (
            <p className="text-sm text-slate-400">
              Loading latest drift analysis...
            </p>
          ) : driftError ? (
            <p className="text-sm text-red-400">{driftError}</p>
          ) : latestAnalysis ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">
                    Overall drift status
                  </p>
                  <p className={`mt-1 text-xl font-bold ${driftColor}`}>
                    {latestAnalysis.overall_drift_level} Drift
                  </p>
                </div>

                <span className="text-xs text-slate-500">
                  Analysis #{latestAnalysis.analysis_id}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Metric
                  label="Features analyzed"
                  value={String(latestAnalysis.features_analyzed)}
                  description="Input features"
                />
                <Metric
                  label="High drift"
                  value={String(latestAnalysis.drift_summary.high)}
                  description="Require investigation"
                />
                <Metric
                  label="Moderate drift"
                  value={String(latestAnalysis.drift_summary.moderate)}
                  description="Worth reviewing"
                />
                <Metric
                  label="Low drift"
                  value={String(latestAnalysis.drift_summary.low)}
                  description="Within low range"
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
                <span className="flex items-center gap-2">
                  <Database size={13} />
                  {latestAnalysis.incoming_records.toLocaleString()} incoming rows
                </span>

                <span className="flex items-center gap-2">
                  <Clock size={13} />
                  {formatDate(latestAnalysis.created_at)}
                </span>
              </div>

              <p className="mt-3 break-all text-xs text-slate-500">
                Source: {latestAnalysis.incoming_filename}
              </p>
            </>
          ) : (
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <CheckCircle2 size={17} />
              No drift analysis has been recorded yet.
            </div>
          )}
        </div>
      </div>

      {/* Model registration */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Database size={16} className="text-indigo-400" />
          <h4 className="text-sm font-semibold text-white">
            Model Registration
          </h4>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-white/[0.07] bg-[#0D121D] p-4">
            <p className="text-xs text-slate-500">Active model version</p>
            <p className="mt-2 break-all text-sm font-semibold text-white">
              {versionName}
            </p>
            <p className="mt-1 text-xs text-emerald-400">
              Registered model
            </p>
          </div>

          <div className="rounded-lg border border-white/[0.07] bg-[#0D121D] p-4">
            <p className="flex items-center gap-2 text-xs text-slate-500">
              <CalendarDays size={13} />
              Training date
            </p>
            <p className="mt-2 text-sm font-semibold text-white">
              {formatDate(trainingDate)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Last recorded training
            </p>
          </div>
        </div>
      </div>

      {/* Scope note */}
      <div className="rounded-lg border border-amber-400/15 bg-amber-400/[0.04] p-4">
        <p className="text-xs leading-5 text-slate-400">
          Model metrics represent saved test-set evaluation results.
          Drift represents input distribution changes. A drift warning does
          not prove that model performance has degraded; validate performance
          using recent labelled data. Continuous monitoring and automatic
          retraining are not yet implemented.
        </p>
      </div>
    </section>
  )
}
