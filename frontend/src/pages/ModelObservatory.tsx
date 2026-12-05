
import { useEffect, useState } from 'react'
import type { ElementType } from 'react'
import DriftMonitoringCenter from '../components/dashboard/DriftMonitoringCenter'
import ModelHealthSummary from '../components/dashboard/ModelHealthSummary'

import {
  Activity,
  AlertCircle,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Database,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Target,
  TrendingUp,
  Upload,
  AlertTriangle,
  XCircle,
} from 'lucide-react'

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import {
  getModelObservatory,
  type ModelObservatoryData,
} from '../services/modelObservatoryService'

import {
  analyzeDrift,
  type DriftAnalysis,
} from '../services/driftService'


const REFERENCE_DATASET_ID = 1

function MetricCard({
  title,
  value,
  description,
  icon: Icon,
}: {
  title: string
  value: string
  description: string
  icon: ElementType
}) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500">{title}</p>
        <Icon size={19} className="text-indigo-400" />
      </div>

      <h3 className="mt-4 text-2xl font-bold tabular-nums text-white">
        {value}
      </h3>

      <p className="mt-1 text-xs text-slate-500">
        {description}
      </p>
    </div>
  )
}


function getDriftColor(level: string) {
  if (level === 'High') return '#EF4444'
  if (level === 'Moderate') return '#F59E0B'
  return '#22C55E'
}


function DriftDetectionPanel() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [driftData, setDriftData] = useState<DriftAnalysis | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleAnalyze = async () => {
    if (!selectedFile) {
      setError('Please select a CSV file first.')
      return
    }

    try {
      setLoading(true)
      setError(null)

      const result = await analyzeDrift(
        REFERENCE_DATASET_ID,
        selectedFile
      )

      setDriftData(result)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to analyze dataset drift.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleFileChange = (file: File | null) => {
    setSelectedFile(file)
    setError(null)
    setDriftData(null)
  }

  const chartData = driftData?.features.map((feature) => ({
    feature: feature.feature,
    psi: feature.psi,
    drift_level: feature.drift_level,
  })) ?? []

  return (
    <section className="space-y-6 rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-7">

      {/* HEADER */}

      <div>
        <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-indigo-400">
          <Activity size={15} />
          Model Monitoring
        </div>

        <h3 className="text-xl font-semibold text-white">
          Data Drift Detection
        </h3>

        <p className="mt-2 text-sm leading-6 text-slate-400">
          Compare incoming telecom customer data against your reference
          dataset and identify changes in feature distributions using PSI.
        </p>
      </div>

      {/* REFERENCE DATASET */}

      <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] p-4">
        <div className="flex items-center gap-3">
          <Database size={19} className="text-indigo-400" />

          <div>
            <p className="text-sm font-medium text-white">
              Reference dataset
            </p>
            <p className="mt-1 text-xs text-slate-500">
              PostgreSQL · Dataset ID #{REFERENCE_DATASET_ID}
            </p>
          </div>

          <span className="ml-auto rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-1 text-[10px] font-medium text-emerald-300">
            Connected
          </span>
        </div>
      </div>

      {/* CSV UPLOAD */}

      <div>
        <label className="mb-3 block text-sm font-medium text-slate-200">
          Upload incoming customer CSV
        </label>

        <label
          htmlFor="drift-csv-upload"
          className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-indigo-400/30 bg-indigo-500/[0.04] px-5 py-8 text-center transition hover:border-indigo-400/60 hover:bg-indigo-500/[0.08]"
        >
          <Upload size={27} className="mb-3 text-indigo-400" />

          <span className="text-sm font-medium text-white">
            {selectedFile ? selectedFile.name : 'Choose a CSV file'}
          </span>

          <span className="mt-2 text-xs text-slate-500">
            {selectedFile
              ? `${(selectedFile.size / 1024).toFixed(1)} KB · Ready to analyze`
              : 'Select a telecom customer CSV from your computer'}
          </span>

          <input
            id="drift-csv-upload"
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(event) =>
              handleFileChange(event.target.files?.[0] ?? null)
            }
          />
        </label>

        <p className="mt-3 text-xs leading-5 text-slate-500">
          Required features: tenure, MonthlyCharges, TotalCharges,
          Contract, InternetService and PaymentMethod.
        </p>
      </div>

      {/* ACTION */}

      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={handleAnalyze}
          disabled={!selectedFile || loading}
          className="flex items-center gap-2 rounded-lg bg-indigo-500 px-5 py-3 text-sm font-medium text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? (
            <>
              <LoaderCircle size={16} className="animate-spin" />
              Analyzing drift...
            </>
          ) : (
            <>
              <Activity size={16} />
              Analyze Drift
            </>
          )}
        </button>

        {selectedFile && (
          <button
            onClick={() => handleFileChange(null)}
            disabled={loading}
            className="rounded-lg border border-white/10 px-4 py-3 text-sm text-slate-400 hover:bg-white/[0.05] disabled:opacity-40"
          >
            Clear file
          </button>
        )}
      </div>

      {/* ERROR */}

      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-red-400/20 bg-red-400/[0.06] p-4">
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-400" />
          <p className="text-sm leading-6 text-red-300">
            {error}
          </p>
        </div>
      )}

      {/* RESULTS */}

      {driftData && (
        <div className="space-y-6 border-t border-white/[0.07] pt-6">

          {/* OVERALL STATUS */}

          <div className="flex flex-col justify-between gap-4 rounded-xl border p-5 md:flex-row md:items-center"
            style={{
              borderColor: `${getDriftColor(driftData.overall_drift_level)}40`,
              backgroundColor: `${getDriftColor(driftData.overall_drift_level)}0D`,
            }}
          >
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Overall drift status
              </p>

              <h4
                className="mt-2 text-2xl font-bold"
                style={{ color: getDriftColor(driftData.overall_drift_level) }}
              >
                {driftData.overall_drift_level} Drift
              </h4>

              <p className="mt-2 text-xs text-slate-400">
                Analysis completed using {driftData.method}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {driftData.overall_drift_level === 'High' ? (
                <AlertTriangle size={30} className="text-red-400" />
              ) : driftData.overall_drift_level === 'Moderate' ? (
                <AlertCircle size={30} className="text-amber-400" />
              ) : (
                <CheckCircle2 size={30} className="text-emerald-400" />
              )}
            </div>
          </div>

          {/* DATASET COUNTS */}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] p-4">
              <p className="text-xs text-slate-500">
                Reference records
              </p>
              <p className="mt-2 text-2xl font-bold text-white">
                {driftData.reference_records.toLocaleString()}
              </p>
            </div>

            <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] p-4">
              <p className="text-xs text-slate-500">
                Incoming records
              </p>
              <p className="mt-2 text-2xl font-bold text-white">
                {driftData.incoming_records.toLocaleString()}
              </p>
            </div>

            <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] p-4">
              <p className="text-xs text-slate-500">
                Features analyzed
              </p>
              <p className="mt-2 text-2xl font-bold text-white">
                {driftData.features_analyzed}
              </p>
            </div>
          </div>

          {/* DRIFT SUMMARY */}

          <div>
            <h4 className="mb-3 text-sm font-semibold text-white">
              Drift severity distribution
            </h4>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-emerald-400/15 bg-emerald-400/[0.05] p-4">
                <p className="text-xs text-emerald-300">Low</p>
                <p className="mt-2 text-2xl font-bold text-emerald-300">
                  {driftData.drift_summary.low}
                </p>
              </div>

              <div className="rounded-lg border border-amber-400/15 bg-amber-400/[0.05] p-4">
                <p className="text-xs text-amber-300">Moderate</p>
                <p className="mt-2 text-2xl font-bold text-amber-300">
                  {driftData.drift_summary.moderate}
                </p>
              </div>

              <div className="rounded-lg border border-red-400/15 bg-red-400/[0.05] p-4">
                <p className="text-xs text-red-300">High</p>
                <p className="mt-2 text-2xl font-bold text-red-300">
                  {driftData.drift_summary.high}
                </p>
              </div>
            </div>
          </div>

          {/* FEATURE PSI CHART */}

          <div className="rounded-xl border border-white/[0.07] bg-[#080B12] p-4 md:p-5">
            <h4 className="text-sm font-semibold text-white">
              Feature-level PSI analysis
            </h4>

            <p className="mt-1 text-xs text-slate-500">
              Higher PSI values indicate larger distribution changes.
            </p>

            <div className="mt-5 h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 5, right: 25, left: 15, bottom: 5 }}
                >
                  <CartesianGrid
                    stroke="#ffffff"
                    strokeOpacity={0.06}
                    horizontal={false}
                  />

                  <XAxis
                    type="number"
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <YAxis
                    type="category"
                    dataKey="feature"
                    width={115}
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111827',
                      border: '1px solid #334155',
                      borderRadius: '10px',
                      color: '#fff',
                    }}
                    formatter={(value) => [
                      Number(value).toFixed(4),
                      'PSI',
                    ]}
                  />

                  <Bar
                    dataKey="psi"
                    name="PSI score"
                    radius={[0, 5, 5, 0]}
                  >
                    {chartData.map((item) => (
                      <Cell
                        key={item.feature}
                        fill={getDriftColor(item.drift_level)}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-400">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                Low: PSI below 0.10
              </span>

              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                Moderate: 0.10–0.20
              </span>

              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                High: 0.20 or above
              </span>
            </div>
          </div>

          {/* FEATURE DETAILS */}

          <div>
            <h4 className="mb-3 text-sm font-semibold text-white">
              Feature monitoring details
            </h4>

            <div className="overflow-x-auto rounded-xl border border-white/[0.07]">
              <table className="w-full min-w-[620px] text-left text-xs">
                <thead className="bg-white/[0.035] text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Feature</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">PSI</th>
                    <th className="px-4 py-3 font-medium">Drift level</th>
                  </tr>
                </thead>

                <tbody>
                  {driftData.features.map((feature) => (
                    <tr
                      key={feature.feature}
                      className="border-t border-white/[0.06]"
                    >
                      <td className="px-4 py-4 font-medium text-slate-200">
                        {feature.feature}
                      </td>

                      <td className="px-4 py-4 capitalize text-slate-400">
                        {feature.feature_type}
                      </td>

                      <td className="px-4 py-4 font-semibold tabular-nums text-white">
                        {feature.psi.toFixed(4)}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className="inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-[10px] font-medium"
                          style={{
                            color: getDriftColor(feature.drift_level),
                            backgroundColor: `${getDriftColor(feature.drift_level)}18`,
                          }}
                        >
                          {feature.drift_level === 'High' ? (
                            <XCircle size={12} />
                          ) : feature.drift_level === 'Moderate' ? (
                            <AlertCircle size={12} />
                          ) : (
                            <CheckCircle2 size={12} />
                          )}

                          {feature.drift_level}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* INTERPRETATION */}

          <div className="rounded-lg border border-indigo-400/15 bg-indigo-500/[0.04] p-4">
            <div className="flex items-center gap-2 text-indigo-300">
              <BrainCircuit size={16} />
              <p className="text-xs font-semibold">
                Analysis interpretation
              </p>
            </div>

            <p className="mt-2 text-xs leading-6 text-slate-400">
              PSI measures changes in feature distributions between
              reference and incoming data. High drift indicates a
              distribution shift that deserves investigation. It does
              not by itself establish model performance degradation
              or prove that retraining is necessary.
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Uploaded file: {driftData.incoming_dataset.filename}
            </p>
          </div>

        </div>
      )}
    </section>
  )
}


function ModelObservatory() {
  const [data, setData] = useState<ModelObservatoryData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = async () => {
    try {
      setLoading(true)
      setError(null)

      const result = await getModelObservatory()
      setData(result)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load model observatory.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <LoaderCircle
            size={30}
            className="mx-auto animate-spin text-indigo-400"
          />
          <p className="mt-4 text-sm text-slate-400">
            Loading model performance data...
          </p>
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-red-500/20 bg-red-500/[0.05] p-6">
        <div className="flex items-center gap-3 text-red-400">
          <AlertCircle size={20} />
          <h3 className="font-semibold">
            Unable to load Model Observatory
          </h3>
        </div>

        <p className="mt-3 text-sm text-slate-400">
          {error || 'No model data available.'}
        </p>

        <button
          onClick={loadData}
          className="mt-5 flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm text-white hover:bg-indigo-400"
        >
          <RefreshCw size={15} />
          Retry
        </button>
      </div>
    )
  }

  const metrics = data.selected_model_metrics

  const comparisonData = Object.entries(data.model_comparison).map(
    ([name, model]) => ({
      name,
      Accuracy: Number((model.accuracy * 100).toFixed(2)),
      Precision: Number((model.precision * 100).toFixed(2)),
      Recall: Number((model.recall * 100).toFixed(2)),
      'F1 Score': Number((model.f1_score * 100).toFixed(2)),
      'ROC-AUC': Number((model.roc_auc * 100).toFixed(2)),
    })
  )

  const performanceMetrics = [
    {
      name: 'Accuracy',
      value: metrics.accuracy,
      description: 'Overall correct predictions',
    },
    {
      name: 'Precision',
      value: metrics.precision,
      description: 'Correct positive predictions',
    },
    {
      name: 'Recall',
      value: metrics.recall,
      description: 'Actual churners detected',
    },
    {
      name: 'F1 Score',
      value: metrics.f1_score,
      description: 'Precision and recall balance',
    },
    {
      name: 'ROC-AUC',
      value: metrics.roc_auc,
      description: 'Class separation capability',
    },
  ]

  const confusionMatrix = metrics.confusion_matrix

  const matrixCells = [
    {
      label: 'True Negatives',
      value: confusionMatrix[0][0],
      description: 'Correctly predicted retained',
    },
    {
      label: 'False Positives',
      value: confusionMatrix[0][1],
      description: 'Retained predicted as churn',
    },
    {
      label: 'False Negatives',
      value: confusionMatrix[1][0],
      description: 'Churners predicted as retained',
    },
    {
      label: 'True Positives',
      value: confusionMatrix[1][1],
      description: 'Correctly detected churners',
    },
  ]

  const trainingDate = new Date(
    data.training_information.trained_at
  )

  const icons: ElementType[] = [
    Target,
    ShieldCheck,
    TrendingUp,
    Activity,
    BrainCircuit,
  ]

  const activeVersion =
    data.model_versions.find((version) => version.is_active) ??
    data.model_versions[0]

  const activeVersionName =
    activeVersion?.version_name ?? 'No registered version'

  return (
    <div className="space-y-8">

      {/* HEADER */}

      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-indigo-400">
            <Activity size={15} />
            Model Intelligence
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-white md:text-3xl">
            Model Observatory
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Monitor model performance, compare algorithms and inspect registered versions.
          </p>
        </div>

        <button
          onClick={loadData}
          className="flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-slate-300 hover:bg-white/[0.08]"
        >
          <RefreshCw size={15} />
          Refresh data
        </button>
      </div>

      {/* MODEL HEALTH SUMMARY */}

      <ModelHealthSummary
        modelName={data.selected_model}
        rocAuc={metrics.roc_auc}
        precision={metrics.precision}
        recall={metrics.recall}
        f1Score={metrics.f1_score}
        versionName={activeVersionName}
        trainingDate={data.training_information.trained_at}
      />

      {/* ACTIVE MODEL */}

      <section className="rounded-xl border border-indigo-400/20 bg-indigo-500/[0.06] p-5 md:p-6">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-indigo-300">
              <ShieldCheck size={16} />
              ACTIVE MODEL
            </div>

            <h3 className="mt-3 text-2xl font-bold text-white">
              {data.selected_model}
            </h3>

            <p className="mt-2 text-sm text-slate-400">
              Selected based on the highest ROC-AUC in the saved training evaluation.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0D121D] p-5">
            <p className="text-xs text-slate-500">
              ROC-AUC Score
            </p>

            <p className="mt-2 text-3xl font-bold tabular-nums text-indigo-300">
              {(metrics.roc_auc * 100).toFixed(2)}%
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Evaluation result
            </p>
          </div>
        </div>
      </section>

      {/* PERFORMANCE METRICS */}

      <section>
        <div className="mb-4">
          <h3 className="text-lg font-semibold text-white">
            Model Performance
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Evaluation metrics for the selected model.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {performanceMetrics.map((metric, index) => (
            <MetricCard
              key={metric.name}
              title={metric.name}
              value={`${(metric.value * 100).toFixed(2)}%`}
              description={metric.description}
              icon={icons[index]}
            />
          ))}
        </div>
      </section>

      {/* ALGORITHM COMPARISON */}

      <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-7">
        <div>
          <h3 className="text-lg font-semibold text-white">
            Algorithm Comparison
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Logistic Regression vs Random Forest.
          </p>
        </div>

        <div className="mt-7 h-[360px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={comparisonData}
              margin={{ top: 10, right: 15, left: 0, bottom: 5 }}
            >
              <CartesianGrid
                stroke="#ffffff"
                strokeOpacity={0.06}
                vertical={false}
              />

              <XAxis
                dataKey="name"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                domain={[0, 100]}
                tick={{ fill: '#64748b', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(value) => `${value}%`}
              />

              <Tooltip
                contentStyle={{
                  backgroundColor: '#111827',
                  border: '1px solid #334155',
                  borderRadius: '10px',
                  color: '#fff',
                }}
                formatter={(value) => [
                  `${Number(value).toFixed(2)}%`,
                  'Score',
                ]}
              />

              <Legend
                wrapperStyle={{
                  fontSize: '11px',
                  color: '#94a3b8',
                }}
              />

              <Bar dataKey="Accuracy" fill="#818cf8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Precision" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Recall" fill="#34d399" radius={[4, 4, 0, 0]} />
              <Bar dataKey="F1 Score" fill="#fbbf24" radius={[4, 4, 0, 0]} />
              <Bar dataKey="ROC-AUC" fill="#c084fc" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4 rounded-lg border border-white/[0.06] bg-white/[0.02] p-4">
          <p className="text-xs leading-5 text-slate-400">
            Random Forest achieved higher accuracy and precision, while
            Logistic Regression achieved higher recall, F1-score and ROC-AUC.
            Logistic Regression was selected using ROC-AUC.
          </p>
        </div>
      </section>

      {/* DATA DRIFT DETECTION */}

      <DriftDetectionPanel />
      <DriftMonitoringCenter />
      {/* CONFUSION MATRIX */}

      <section className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-7">
          <div>
            <h3 className="text-lg font-semibold text-white">
              Confusion Matrix
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              {data.selected_model} · Test dataset
            </p>
          </div>

          <div className="mt-7">
            <div className="mb-3 text-center text-xs text-slate-400">
              Predicted class
            </div>

            <div className="grid grid-cols-[auto_1fr_1fr] gap-2">
              <div />

              <div className="pb-2 text-center text-xs text-slate-500">
                Retained
              </div>

              <div className="pb-2 text-center text-xs text-slate-500">
                Churn
              </div>

              <div className="flex items-center justify-center text-xs text-slate-500 [writing-mode:vertical-rl] rotate-180">
                Actual retained
              </div>

              <div className="flex min-h-[105px] flex-col items-center justify-center rounded-lg border border-emerald-400/20 bg-emerald-400/10">
                <span className="text-2xl font-bold text-emerald-300">
                  {confusionMatrix[0][0]}
                </span>
                <span className="mt-1 text-[10px] text-slate-400">
                  True Negative
                </span>
              </div>

              <div className="flex min-h-[105px] flex-col items-center justify-center rounded-lg border border-amber-400/20 bg-amber-400/10">
                <span className="text-2xl font-bold text-amber-300">
                  {confusionMatrix[0][1]}
                </span>
                <span className="mt-1 text-[10px] text-slate-400">
                  False Positive
                </span>
              </div>

              <div className="flex items-center justify-center text-xs text-slate-500 [writing-mode:vertical-rl] rotate-180">
                Actual churn
              </div>

              <div className="flex min-h-[105px] flex-col items-center justify-center rounded-lg border border-red-400/20 bg-red-400/10">
                <span className="text-2xl font-bold text-red-300">
                  {confusionMatrix[1][0]}
                </span>
                <span className="mt-1 text-[10px] text-slate-400">
                  False Negative
                </span>
              </div>

              <div className="flex min-h-[105px] flex-col items-center justify-center rounded-lg border border-emerald-400/20 bg-emerald-400/10">
                <span className="text-2xl font-bold text-emerald-300">
                  {confusionMatrix[1][1]}
                </span>
                <span className="mt-1 text-[10px] text-slate-400">
                  True Positive
                </span>
              </div>
            </div>
          </div>

          <p className="mt-5 text-xs leading-5 text-slate-500">
            False negatives are actual churners incorrectly classified as
            retained. These are especially important for customer retention.
          </p>
        </div>

        {/* EVALUATION BREAKDOWN */}

        <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-7">
          <h3 className="text-lg font-semibold text-white">
            Evaluation Breakdown
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Detailed classification results.
          </p>

          <div className="mt-6 space-y-4">
            {matrixCells.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] p-4"
              >
                <div>
                  <p className="text-sm font-medium text-slate-200">
                    {item.label}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {item.description}
                  </p>
                </div>

                <span className="text-xl font-bold tabular-nums text-white">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TRAINING INFORMATION */}

      <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-7">
        <div className="flex items-center gap-3">
          <Database size={19} className="text-indigo-400" />

          <div>
            <h3 className="text-lg font-semibold text-white">
              Training Information
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              Dataset and evaluation details.
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500">Total records</p>
            <p className="mt-2 text-2xl font-bold text-white">
              {data.training_information.total_records.toLocaleString()}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Training records</p>
            <p className="mt-2 text-2xl font-bold text-white">
              {data.training_information.training_records.toLocaleString()}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Testing records</p>
            <p className="mt-2 text-2xl font-bold text-white">
              {data.training_information.testing_records.toLocaleString()}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Training date</p>
            <p className="mt-2 text-sm font-semibold text-white">
              {trainingDate.toLocaleDateString('en-IN')}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {trainingDate.toLocaleTimeString('en-IN')}
            </p>
          </div>
        </div>

        <div className="mt-6 border-t border-white/[0.06] pt-5">
          <p className="text-xs text-slate-500">
            Training dataset
          </p>

          <p className="mt-2 break-all text-sm text-slate-300">
            {data.training_information.dataset}
          </p>
        </div>
      </section>

      {/* MODEL VERSION HISTORY */}

      <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-7">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-white">
              Model Version History
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              Registered model versions stored in your database.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Clock size={15} />
            {data.total_model_versions} versions
          </div>
        </div>

        {data.model_versions.length === 0 ? (
          <div className="mt-6 rounded-lg border border-white/[0.06] p-6 text-center">
            <p className="text-sm text-slate-400">
              No registered model versions found.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {data.model_versions.map((version) => (
              <div
                key={version.id}
                className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-4"
              >
                <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-semibold text-white">
                        {version.version_name}
                      </h4>

                      {version.is_active && (
                        <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-1 text-[10px] font-medium text-emerald-300">
                          ACTIVE
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-xs text-slate-500">
                      {version.algorithm} · Version ID #{version.id}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {new Date(version.created_at).toLocaleString('en-IN')}
                    </p>
                  </div>

                  {version.metrics && (
                    <div className="flex gap-5">
                      <div>
                        <p className="text-[10px] text-slate-500">
                          Accuracy
                        </p>
                        <p className="mt-1 text-sm font-semibold text-white">
                          {(version.metrics.accuracy * 100).toFixed(2)}%
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] text-slate-500">
                          ROC-AUC
                        </p>
                        <p className="mt-1 text-sm font-semibold text-indigo-300">
                          {(version.metrics.roc_auc * 100).toFixed(2)}%
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* MONITORING STATUS */}

      <div className="flex items-start gap-3 rounded-xl border border-amber-400/10 bg-amber-400/[0.04] p-5">
        <Activity size={18} className="mt-0.5 shrink-0 text-amber-300" />

        <div>
          <h4 className="text-sm font-semibold text-white">
            Monitoring status
          </h4>

          <p className="mt-2 text-xs leading-6 text-slate-400">
            Data drift detection, historical analysis tracking, and
database-backed alerts are implemented. Alerts support
acknowledgement and resolution. Continuous background
monitoring, live production performance tracking, and
automatic model retraining are planned enhancements.
          </p>
        </div>
      </div>

    </div>
  )
}

export default ModelObservatory
