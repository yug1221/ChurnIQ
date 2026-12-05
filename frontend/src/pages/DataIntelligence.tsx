
import { useEffect, useMemo, useRef, useState } from 'react'
import { useDataset } from '../context/DatasetContext'

import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Database,
  Eye,
  FileSpreadsheet,
  FileUp,
  Info,
  RefreshCw,
  Rows3,
  ShieldCheck,
  UploadCloud,
  X,
} from 'lucide-react'

import {
  getDatasets,
  getDatasetPreview,
  uploadDataset,
  type DatasetHistoryResponse,
  type DatasetPreviewResponse,
  type DatasetUploadResponse,
} from '../services/datasetService'

function formatNumber(value: number) {
  return value.toLocaleString('en-IN')
}

function formatDate(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function getErrorMessage(err: unknown, fallback: string) {
  if (
    typeof err === 'object' &&
    err !== null &&
    'response' in err
  ) {
    const axiosError = err as {
      response?: { data?: { detail?: string } }
      message?: string
    }

    return (
      axiosError.response?.data?.detail ||
      axiosError.message ||
      fallback
    )
  }

  return err instanceof Error ? err.message : fallback
}

function StatCard({
  label,
  value,
  helper,
  icon: Icon,
}: {
  label: string
  value: string
  helper: string
  icon: typeof Database
}) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-400">{label}</p>
        <Icon size={17} className="text-indigo-400" />
      </div>

      <p className="mt-4 text-2xl font-semibold text-white">
        {value}
      </p>

      <p className="mt-1 text-[11px] text-slate-500">
        {helper}
      </p>
    </div>
  )
}

function DataIntelligence() {
  const inputRef = useRef<HTMLInputElement>(null)

  // Global active dataset
  const { activeDatasetId, setActiveDatasetId } = useDataset()

  // Upload states
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [result, setResult] = useState<DatasetUploadResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [showColumns, setShowColumns] = useState(false)

  // Dataset history states
  const [history, setHistory] =
    useState<DatasetHistoryResponse | null>(null)

  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState('')
  const [historyPage, setHistoryPage] = useState(1)

  // Preview states
  const [selectedDatasetId, setSelectedDatasetId] =
    useState<number | null>(null)

  const [preview, setPreview] =
    useState<DatasetPreviewResponse | null>(null)

  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState('')

  // Calculate missing values
  const missingTotal = useMemo(() => {
    if (!result) return 0

    return Object.values(result.profile.missing_values).reduce(
      (total, count) => total + count,
      0,
    )
  }, [result])

  const columnsWithMissing = useMemo(() => {
    if (!result) return []

    return Object.entries(result.profile.missing_values).filter(
      ([, count]) => count > 0,
    )
  }, [result])

  // Load dataset history
  async function loadHistory(page = 1) {
    try {
      setHistoryLoading(true)
      setHistoryError('')

      const response = await getDatasets(page, 10)

      setHistory(response)
      setHistoryPage(page)

      if (
        selectedDatasetId === null ||
        !response.datasets.some(
          (dataset) => dataset.dataset_id === selectedDatasetId,
        )
      ) {
        setSelectedDatasetId(
          response.datasets[0]?.dataset_id ?? null,
        )
      }
    } catch (err) {
      setHistoryError(
        getErrorMessage(err, 'Could not load dataset history.'),
      )
    } finally {
      setHistoryLoading(false)
    }
  }

  // Load history when page opens
  useEffect(() => {
    void loadHistory(1)
  }, [])

  // Load selected dataset preview
  async function loadPreview(datasetId: number) {
    try {
      setPreviewLoading(true)
      setPreviewError('')
      setPreview(null)

      const response = await getDatasetPreview(datasetId, 20)

      setPreview(response)
    } catch (err) {
      setPreviewError(
        getErrorMessage(err, 'Could not load dataset preview.'),
      )
    } finally {
      setPreviewLoading(false)
    }
  }

  useEffect(() => {
    if (selectedDatasetId !== null) {
      void loadPreview(selectedDatasetId)
    } else {
      setPreview(null)
    }
  }, [selectedDatasetId])

  // Validate selected file
  function acceptFile(file?: File) {
    setError('')
    setResult(null)

    if (!file) {
      setSelectedFile(null)
      return
    }

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setSelectedFile(null)
      setError('Only CSV files are supported.')
      return
    }

    if (file.size > 20 * 1024 * 1024) {
      setSelectedFile(null)
      setError('The selected file exceeds the 20 MB upload limit.')
      return
    }

    setSelectedFile(file)
  }

  // Upload dataset
  async function handleUpload() {
    if (!selectedFile) {
      setError('Choose a CSV file before uploading.')
      return
    }

    try {
      setLoading(true)
      setError('')

      const response = await uploadDataset(
        selectedFile,
        'telecom',
      )

      setResult(response)
      setSelectedFile(null)

      if (inputRef.current) {
        inputRef.current.value = ''
      }

      // Refresh history after successful upload
      await loadHistory(1)

      // Select newly uploaded dataset for preview only.
      setSelectedDatasetId(response.dataset_id)
    } catch (err) {
      setError(
        getErrorMessage(err, 'Dataset upload failed.'),
      )
    } finally {
      setLoading(false)
    }
  }

  // Pagination
  function changeHistoryPage(page: number) {
    if (!history) return

    if (page < 1 || page > history.total_pages) return

    void loadHistory(page)
  }

  // Set active dataset
  function handleSetActive(datasetId: number) {
    setActiveDatasetId(datasetId)
  }

  // Current active dataset information
  const activeDataset = history?.datasets.find(
    (dataset) => dataset.dataset_id === activeDatasetId,
  )

  return (
    <div className="space-y-7">

      {/* PAGE HEADER */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />

            <span className="text-[10px] font-semibold tracking-[0.16em] text-slate-500">
              DATA OPERATIONS
            </span>
          </div>

          <h2 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
            Data Intelligence
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Upload, validate and profile your telecom customer data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-emerald-400/20 bg-emerald-400/[0.06] px-3 py-2 text-xs text-emerald-300">
            <Database size={13} className="mr-2 inline" />
            Active Dataset #{activeDatasetId}
          </span>

          <span className="rounded-lg border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-xs text-slate-400">
            Telecom · CSV ingestion
          </span>
        </div>
      </div>

      {/* ACTIVE DATASET INFORMATION */}

      <section className="rounded-xl border border-emerald-400/15 bg-emerald-400/[0.035] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-400/[0.08] text-emerald-400">
              <Database size={19} />
            </div>

            <div>
              <p className="text-sm font-semibold text-white">
                Active dataset
              </p>

              <p className="mt-1 text-xs text-slate-400">
                {activeDataset
                  ? activeDataset.filename
                  : `Dataset #${activeDatasetId} selected`}
              </p>
            </div>
          </div>

          <span className="rounded-full border border-emerald-400/20 bg-emerald-400/[0.06] px-3 py-1.5 text-[11px] font-medium text-emerald-300">
            Currently selected
          </span>
        </div>

        <p className="mt-3 text-[11px] leading-5 text-slate-500">
          This dataset selection is shared across ChurnIQ and is saved
          in your browser. Preview selection does not change the active
          dataset.
        </p>
      </section>

      {/* UPLOAD SECTION */}

      <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-6">
        <div className="flex items-center gap-2">
          <UploadCloud size={18} className="text-indigo-400" />

          <h3 className="text-sm font-semibold text-white">
            Upload dataset
          </h3>
        </div>

        <p className="mt-1 text-xs text-slate-500">
          Upload a telecom customer CSV. ChurnIQ validates required
          columns and generates a data profile automatically.
        </p>

        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(event) =>
            acceptFile(event.target.files?.[0])
          }
        />

        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              inputRef.current?.click()
            }
          }}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            acceptFile(event.dataTransfer.files?.[0])
          }}
          className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-5 py-10 text-center transition ${
            dragging
              ? 'border-indigo-400 bg-indigo-400/[0.08]'
              : 'border-slate-700 bg-slate-950/40 hover:border-indigo-400/50 hover:bg-indigo-400/[0.025]'
          }`}
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-400/15 bg-indigo-400/[0.08] text-indigo-400">
            <FileUp size={22} />
          </div>

          <p className="text-sm font-medium text-slate-200">
            Drop your CSV file here or browse
          </p>

          <p className="mt-2 text-xs text-slate-500">
            CSV only · Maximum file size 20 MB · Telecom schema
          </p>
        </div>

        {selectedFile && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-indigo-400/15 bg-indigo-400/[0.04] p-3">
            <div className="flex min-w-0 items-center gap-3">
              <FileSpreadsheet
                size={19}
                className="shrink-0 text-emerald-400"
              />

              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-200">
                  {selectedFile.name}
                </p>

                <p className="text-[11px] text-slate-500">
                  {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => acceptFile(undefined)}
              aria-label="Remove selected file"
              className="rounded-md p-2 text-slate-400 hover:bg-white/[0.06] hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-400/20 bg-red-400/[0.05] p-3 text-xs text-red-300">
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-[11px] text-slate-500">
            <ShieldCheck size={14} className="text-emerald-400" />
            Required columns are checked by the backend.
          </p>

          <button
            type="button"
            onClick={() => void handleUpload()}
            disabled={!selectedFile || loading}
            className="flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? (
              <>
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Uploading and profiling...
              </>
            ) : (
              <>
                <UploadCloud size={15} />
                Upload and profile
              </>
            )}
          </button>
        </div>
      </section>

      {/* UPLOAD RESULT */}

      {result && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <CheckCircle2
                  size={17}
                  className="text-emerald-400"
                />

                <h3 className="text-sm font-semibold text-white">
                  Dataset uploaded successfully
                </h3>
              </div>

              <p className="mt-1 text-xs text-slate-500">
                {result.filename} · Dataset #{result.dataset_id} · {result.status}
              </p>
            </div>

            <span className="rounded-full border border-emerald-400/20 bg-emerald-400/[0.06] px-3 py-1.5 text-xs text-emerald-400">
              Profile generated
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total rows"
              value={formatNumber(result.profile.total_rows)}
              helper="Records in uploaded file"
              icon={Rows3}
            />

            <StatCard
              label="Total columns"
              value={formatNumber(result.profile.total_columns)}
              helper="Detected data fields"
              icon={Database}
            />

            <StatCard
              label="Missing values"
              value={formatNumber(missingTotal)}
              helper={`${columnsWithMissing.length} columns affected`}
              icon={AlertCircle}
            />

            <StatCard
              label="Duplicate rows"
              value={formatNumber(result.profile.duplicate_rows)}
              helper="Exact duplicate records"
              icon={FileSpreadsheet}
            />
          </div>

          {/* CHURN DISTRIBUTION */}

          <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Churn distribution
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  Label counts returned by the dataset profiler
                </p>
              </div>

              <span className="text-xs text-slate-500">
                {formatNumber(result.profile.total_rows)} total rows
              </span>
            </div>

            <div className="mt-5 space-y-4">
              {Object.entries(
                result.profile.churn_distribution,
              ).map(([label, count]) => {
                const percentage =
                  result.profile.total_rows > 0
                    ? (count / result.profile.total_rows) * 100
                    : 0

                const isChurn = label.toLowerCase() === 'yes'

                return (
                  <div key={label}>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="text-slate-300">
                        Churn: {label || 'Blank'}
                      </span>

                      <span className="text-slate-400">
                        {formatNumber(count)} · {percentage.toFixed(1)}%
                      </span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          isChurn ? 'bg-red-400' : 'bg-emerald-400'
                        }`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          {/* COLUMN PROFILE */}

          <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-6">
            <button
              type="button"
              onClick={() => setShowColumns((current) => !current)}
              aria-expanded={showColumns}
              className="flex w-full items-center justify-between gap-3 text-left"
            >
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Column profile
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  {result.profile.total_columns} detected columns and their missing-value counts
                </p>
              </div>

              {showColumns ? (
                <ChevronUp size={17} className="text-slate-400" />
              ) : (
                <ChevronDown size={17} className="text-slate-400" />
              )}
            </button>

            {showColumns && (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.07] text-slate-500">
                      <th className="pb-3 pr-4 font-medium">Column</th>
                      <th className="pb-3 pr-4 font-medium">Missing values</th>
                      <th className="pb-3 font-medium">Completeness</th>
                    </tr>
                  </thead>

                  <tbody>
                    {result.profile.column_names.map((column) => {
                      const missing =
                        result.profile.missing_values[column] ?? 0

                      const completeness =
                        result.profile.total_rows > 0
                          ? ((result.profile.total_rows - missing) /
                              result.profile.total_rows) *
                            100
                          : 0

                      return (
                        <tr
                          key={column}
                          className="border-b border-white/[0.05] last:border-0"
                        >
                          <td className="py-3 pr-4 font-medium text-slate-200">
                            {column}
                          </td>

                          <td className="py-3 pr-4 text-slate-400">
                            {formatNumber(missing)}
                          </td>

                          <td className="py-3 text-slate-400">
                            {completeness.toFixed(1)}%
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* DATASET HISTORY */}

      <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Database size={17} className="text-indigo-400" />

              <h3 className="text-sm font-semibold text-white">
                Dataset history
              </h3>
            </div>

            <p className="mt-1 text-xs text-slate-500">
              Previously uploaded datasets available in ChurnIQ.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadHistory(historyPage)}
            disabled={historyLoading}
            className="flex items-center gap-2 rounded-lg border border-white/[0.08] px-3 py-2 text-xs text-slate-300 transition hover:bg-white/[0.05] disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={historyLoading ? 'animate-spin' : ''}
            />
            Refresh
          </button>
        </div>

        {historyError && (
          <div className="mt-4 rounded-lg border border-red-400/20 bg-red-400/[0.05] p-3 text-xs text-red-300">
            {historyError}
          </div>
        )}

        {historyLoading ? (
          <p className="mt-5 text-xs text-slate-500">
            Loading dataset history...
          </p>
        ) : history && history.datasets.length > 0 ? (
          <>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[750px] text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.07] text-slate-500">
                    <th className="pb-3 pr-4 font-medium">Dataset</th>
                    <th className="pb-3 pr-4 font-medium">Industry</th>
                    <th className="pb-3 pr-4 font-medium">Records</th>
                    <th className="pb-3 pr-4 font-medium">Uploaded</th>
                    <th className="pb-3 pr-4 font-medium">Status</th>
                    <th className="pb-3 font-medium">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {history.datasets.map((dataset) => {
                    const isActive =
                      activeDatasetId === dataset.dataset_id

                    return (
                      <tr
                        key={dataset.dataset_id}
                        className={`border-b border-white/[0.05] last:border-0 ${
                          isActive
                            ? 'bg-emerald-400/[0.035]'
                            : selectedDatasetId === dataset.dataset_id
                              ? 'bg-indigo-400/[0.045]'
                              : ''
                        }`}
                      >
                        <td className="max-w-[240px] py-3 pr-4">
                          <p className="font-medium text-slate-200">
                            Dataset #{dataset.dataset_id}
                          </p>

                          <p
                            className="mt-1 truncate text-[11px] text-slate-500"
                            title={dataset.filename}
                          >
                            {dataset.filename}
                          </p>
                        </td>

                        <td className="py-3 pr-4 capitalize text-slate-400">
                          {dataset.industry}
                        </td>

                        <td className="py-3 pr-4 text-slate-300">
                          {formatNumber(dataset.total_rows)}
                        </td>

                        <td className="py-3 pr-4 text-slate-400">
                          {formatDate(dataset.created_at)}
                        </td>

                        <td className="py-3 pr-4">
                          <span className="rounded-full border border-white/[0.08] bg-white/[0.025] px-2 py-1 text-[10px] text-slate-300">
                            {dataset.status}
                          </span>
                        </td>

                        <td className="py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedDatasetId(dataset.dataset_id)
                              }
                              className="inline-flex items-center gap-1.5 rounded-md border border-indigo-400/20 px-2.5 py-1.5 text-[11px] font-medium text-indigo-300 hover:bg-indigo-400/[0.08]"
                            >
                              <Eye size={13} />
                              Preview
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleSetActive(dataset.dataset_id)
                              }
                              disabled={isActive}
                              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition ${
                                isActive
                                  ? 'cursor-default border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-300'
                                  : 'border-white/[0.1] text-slate-300 hover:bg-white/[0.05]'
                              }`}
                            >
                              {isActive ? (
                                <>
                                  <CheckCircle2 size={13} />
                                  Active
                                </>
                              ) : (
                                'Set Active'
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-[11px] text-slate-500">
                {formatNumber(history.total)} dataset(s) · Page {history.page} of {history.total_pages}
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => changeHistoryPage(historyPage - 1)}
                  disabled={historyPage <= 1}
                  aria-label="Previous history page"
                  className="rounded-md border border-white/[0.08] p-2 text-slate-300 hover:bg-white/[0.05] disabled:opacity-30"
                >
                  <ChevronLeft size={15} />
                </button>

                <button
                  type="button"
                  onClick={() => changeHistoryPage(historyPage + 1)}
                  disabled={historyPage >= history.total_pages}
                  aria-label="Next history page"
                  className="rounded-md border border-white/[0.08] p-2 text-slate-300 hover:bg-white/[0.05] disabled:opacity-30"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </>
        ) : (
          <p className="mt-5 text-xs text-slate-500">
            No datasets have been uploaded yet.
          </p>
        )}
      </section>

      {/* DATASET PREVIEW */}

      <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Eye size={17} className="text-indigo-400" />

              <h3 className="text-sm font-semibold text-white">
                Dataset preview
              </h3>
            </div>

            <p className="mt-1 text-xs text-slate-500">
              Inspect the first 20 records from a selected uploaded CSV.
            </p>
          </div>

          {history && history.datasets.length > 0 && (
            <select
              value={selectedDatasetId ?? ''}
              onChange={(event) =>
                setSelectedDatasetId(
                  event.target.value
                    ? Number(event.target.value)
                    : null,
                )
              }
              className="max-w-full rounded-lg border border-white/[0.1] bg-[#111827] px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-400"
            >
              {history.datasets.map((dataset) => (
                <option
                  key={dataset.dataset_id}
                  value={dataset.dataset_id}
                >
                  Dataset #{dataset.dataset_id} · {dataset.filename}
                </option>
              ))}
            </select>
          )}
        </div>

        {previewLoading && (
          <p className="mt-5 text-xs text-slate-500">
            Loading preview...
          </p>
        )}

        {previewError && (
          <div className="mt-4 rounded-lg border border-red-400/20 bg-red-400/[0.05] p-3 text-xs text-red-300">
            {previewError}
          </div>
        )}

        {!previewLoading && preview && (
          <>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-slate-400">
              <span>Dataset #{preview.dataset_id}</span>

              <span>
                {formatNumber(preview.total_rows)} total records
              </span>

              <span>
                Showing {formatNumber(preview.preview_rows)} rows
              </span>

              <span>{preview.columns.length} columns</span>
            </div>

            <div className="mt-4 max-h-[520px] overflow-auto rounded-lg border border-white/[0.07]">
              <table className="w-full min-w-max text-left text-xs">
                <thead className="sticky top-0 z-10 bg-[#151D2B]">
                  <tr>
                    {preview.columns.map((column) => (
                      <th
                        key={column}
                        className="whitespace-nowrap border-b border-white/[0.08] px-3 py-3 font-medium text-slate-400"
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {preview.records.map((record, rowIndex) => (
                    <tr
                      key={`${preview.dataset_id}-${rowIndex}`}
                      className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.025]"
                    >
                      {preview.columns.map((column) => (
                        <td
                          key={column}
                          className="whitespace-nowrap px-3 py-2.5 text-slate-300"
                        >
                          {record[column] === null ||
                          record[column] === undefined ? (
                            <span className="text-slate-600">—</span>
                          ) : (
                            String(record[column])
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {!previewLoading && !preview && !previewError && (
          <p className="mt-5 text-xs text-slate-500">
            Select a dataset from history to preview its records.
          </p>
        )}
      </section>

      {/* INFORMATION */}

      <div className="flex items-start gap-2 rounded-lg border border-indigo-400/15 bg-indigo-400/[0.035] p-4">
        <Info
          size={15}
          className="mt-0.5 shrink-0 text-indigo-400"
        />

        <p className="text-xs leading-5 text-slate-400">
          Uploading and profiling a dataset stores its file and metadata.
          It does not automatically import its rows into the customer
          table or generate predictions. Those are separate backend
          operations. Select an imported dataset as active to use it
          throughout ChurnIQ.
        </p>
      </div>
    </div>
  )
}

export default DataIntelligence
