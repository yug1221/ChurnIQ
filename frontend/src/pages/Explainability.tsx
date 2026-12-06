
import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  BrainCircuit,
  ChartNoAxesColumnIncreasing,
  Info,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import {
  getGlobalExplanation,
  getCustomerExplanation,
  type GlobalExplanation,
  type CustomerExplanation,
} from '../services/explainabilityService'
import API_ORIGIN from '../services/apiConfig'

interface CustomerOption {
  customer_id: number
  external_id: string
  risk_level: string
  churn_probability: number
}

const API_BASE_URL = `${API_ORIGIN}/api`
const PAGE_SIZE = 20

function Explainability() {
  const [data, setData] = useState<GlobalExplanation | null>(null)

  const [customers, setCustomers] = useState<CustomerOption[]>([])
  const [selectedCustomerId, setSelectedCustomerId] = useState('1')

  const [customerExplanation, setCustomerExplanation] =
    useState<CustomerExplanation | null>(null)

  const [searchInput, setSearchInput] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [riskFilter, setRiskFilter] = useState('')

  const [page, setPage] = useState(1)
  const [totalCustomers, setTotalCustomers] = useState(0)
  const [totalPages, setTotalPages] = useState(0)

  const [loading, setLoading] = useState(true)
  const [customerListLoading, setCustomerListLoading] = useState(true)
  const [customerLoading, setCustomerLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)
  const [customerError, setCustomerError] = useState<string | null>(null)

  // --------------------------------------------------
  // GLOBAL EXPLANATIONS
  // --------------------------------------------------

  const loadGlobalData = async () => {
    try {
      setLoading(true)
      setError(null)

      const result = await getGlobalExplanation(1)
      setData(result)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load global explanations.'
      )
    } finally {
      setLoading(false)
    }
  }

  // --------------------------------------------------
  // SEARCHABLE CUSTOMER DIRECTORY
  // --------------------------------------------------

  const loadCustomers = async () => {
    try {
      setCustomerListLoading(true)
      setCustomerError(null)

      const params = new URLSearchParams({
        dataset_id: '1',
        page: String(page),
        page_size: String(PAGE_SIZE),
      })

      if (appliedSearch.trim()) {
        params.set('search', appliedSearch.trim())
      }

      if (riskFilter) {
        params.set('risk_level', riskFilter)
      }

      const response = await fetch(
        `${API_BASE_URL}/predictions/?${params.toString()}`
      )

      if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(
          result?.detail || 'Unable to load customer directory.'
        )
      }

      const result = await response.json()

      setCustomers(result.predictions || [])
      setTotalCustomers(result.total_predictions || 0)
      setTotalPages(result.total_pages || 0)

      // Keep the selected customer if it exists on this page.
      const currentCustomerExists = result.predictions?.some(
        (item: CustomerOption) =>
          String(item.customer_id) === selectedCustomerId
      )

      if (!currentCustomerExists && result.predictions?.length > 0) {
        setSelectedCustomerId(
          String(result.predictions[0].customer_id)
        )
      }

      if (!result.predictions?.length) {
        setSelectedCustomerId('')
        setCustomerExplanation(null)
      }
    } catch (err) {
      setCustomerError(
        err instanceof Error
          ? err.message
          : 'Unable to load customers.'
      )
    } finally {
      setCustomerListLoading(false)
    }
  }

  useEffect(() => {
    loadGlobalData()
  }, [])

  useEffect(() => {
    loadCustomers()
  }, [page, appliedSearch, riskFilter])

  // --------------------------------------------------
  // INDIVIDUAL CUSTOMER EXPLANATION
  // --------------------------------------------------

  const loadCustomerExplanation = async (customerId: number) => {
    try {
      setCustomerLoading(true)
      setCustomerError(null)
      setCustomerExplanation(null)

      const result = await getCustomerExplanation(customerId)
      setCustomerExplanation(result)
    } catch (err) {
      setCustomerError(
        err instanceof Error
          ? err.message
          : 'Unable to load customer explanation.'
      )
    } finally {
      setCustomerLoading(false)
    }
  }

  useEffect(() => {
    if (selectedCustomerId) {
      loadCustomerExplanation(Number(selectedCustomerId))
    }
  }, [selectedCustomerId])

  // --------------------------------------------------
  // GLOBAL FEATURE GROUPING
  // --------------------------------------------------

  const groupedFeatures = useMemo(() => {
    if (!data) return []

    const groups: Record<string, number> = {}

    data.features.forEach((item) => {
      let groupName = item.feature

      if (item.feature.startsWith('Contract_')) {
        groupName = 'Contract'
      } else if (item.feature.startsWith('InternetService_')) {
        groupName = 'Internet Service'
      } else if (item.feature.startsWith('PaymentMethod_')) {
        groupName = 'Payment Method'
      }

      groups[groupName] = (groups[groupName] || 0) + item.importance
    })

    return Object.entries(groups)
      .map(([feature, importance]) => ({
        feature,
        importance: Number(importance.toFixed(5)),
      }))
      .sort((a, b) => b.importance - a.importance)
  }, [data])

  const topFeatures = groupedFeatures.slice(0, 8)
  const highestFeature = topFeatures[0]

  // --------------------------------------------------
  // INDIVIDUAL SHAP CHART DATA
  // --------------------------------------------------

  const customerChartData = useMemo(() => {
    if (!customerExplanation) return []

    return [...customerExplanation.contributions].sort(
      (a, b) => Math.abs(b.shap_value) - Math.abs(a.shap_value)
    )
  }, [customerExplanation])

  // --------------------------------------------------
  // SEARCH SUBMISSION
  // --------------------------------------------------

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPage(1)
    setAppliedSearch(searchInput.trim())
  }

  const handleRiskFilter = (value: string) => {
    setPage(1)
    setRiskFilter(value)
  }

  const handleRefresh = () => {
    loadGlobalData()
    loadCustomers()

    if (selectedCustomerId) {
      loadCustomerExplanation(Number(selectedCustomerId))
    }
  }

  // --------------------------------------------------
  // LOADING STATE
  // --------------------------------------------------

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <LoaderCircle
            className="mx-auto animate-spin text-indigo-400"
            size={30}
          />
          <p className="mt-4 text-sm text-slate-400">
            Analyzing model explanations...
          </p>
        </div>
      </div>
    )
  }

  // --------------------------------------------------
  // ERROR STATE
  // --------------------------------------------------

  if (error) {
    return (
      <div className="rounded-xl border border-red-500/20 bg-red-500/[0.05] p-6">
        <div className="flex items-center gap-3 text-red-400">
          <AlertCircle size={20} />
          <h2 className="font-semibold">
            Unable to load explanations
          </h2>
        </div>

        <p className="mt-3 text-sm text-slate-400">{error}</p>

        <button
          onClick={loadGlobalData}
          className="mt-5 flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400"
        >
          <RefreshCw size={15} />
          Retry
        </button>
      </div>
    )
  }

  if (!data) return null

  return (
    <div className="space-y-8">

      {/* PAGE HEADER */}

      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-indigo-400">
            <BrainCircuit size={15} />
            Model Intelligence
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-white md:text-3xl">
            Explainability Studio
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Understand the factors influencing your model's churn predictions.
          </p>
        </div>

        <button
          onClick={handleRefresh}
          className="flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-slate-300 transition hover:bg-white/[0.08]"
        >
          <RefreshCw size={15} />
          Refresh analysis
        </button>
      </div>

      {/* MODEL METRICS */}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">Explanation method</p>
            <BrainCircuit size={18} className="text-indigo-400" />
          </div>
          <h3 className="mt-4 text-xl font-semibold text-white">
            {data.explanation_method}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Model interpretation framework
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">Active model</p>
            <ShieldCheck size={18} className="text-emerald-400" />
          </div>
          <h3 className="mt-4 text-xl font-semibold text-white">
            {data.model_name}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Trained churn prediction model
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">Customers analyzed</p>
            <ChartNoAxesColumnIncreasing size={18} className="text-cyan-400" />
          </div>
          <h3 className="mt-4 text-2xl font-semibold tabular-nums text-white">
            {data.customers_analyzed.toLocaleString()}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Global SHAP sample
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">Dataset size</p>
            <ChartNoAxesColumnIncreasing size={18} className="text-purple-400" />
          </div>
          <h3 className="mt-4 text-2xl font-semibold tabular-nums text-white">
            {data.total_customers.toLocaleString()}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Total customers in dataset
          </p>
        </div>

      </div>

      {/* GLOBAL FEATURE IMPORTANCE */}

      <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-7">

        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <h3 className="text-lg font-semibold text-white">
              Global Feature Importance
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Which customer attributes have the greatest overall influence?
            </p>
          </div>

          <span className="w-fit rounded-full border border-indigo-400/20 bg-indigo-400/10 px-3 py-1 text-xs text-indigo-300">
            Mean absolute SHAP
          </span>
        </div>

        <div className="mt-8 h-[360px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={topFeatures}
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
                width={125}
                tick={{ fill: '#cbd5e1', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />

              <Tooltip
                cursor={{ fill: '#ffffff', fillOpacity: 0.04 }}
                contentStyle={{
                  backgroundColor: '#111827',
                  border: '1px solid #334155',
                  borderRadius: '10px',
                  color: '#fff',
                }}
                formatter={(value) => [
                  Number(value).toFixed(5),
                  'SHAP importance',
                ]}
              />

              <Bar
                dataKey="importance"
                fill="#818cf8"
                radius={[0, 5, 5, 0]}
                barSize={22}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-5 flex items-start gap-3 rounded-lg border border-indigo-400/10 bg-indigo-400/[0.05] p-4">
          <Info size={17} className="mt-0.5 shrink-0 text-indigo-300" />
          <p className="text-xs leading-5 text-slate-400">
            Categorical features are grouped by their original customer
            attributes. Higher values indicate greater overall contribution
            magnitude, not necessarily higher churn risk.
          </p>
        </div>
      </section>

      {/* GLOBAL FEATURE RANKING */}

      <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-7">

        <h3 className="text-lg font-semibold text-white">
          Global Feature Ranking
        </h3>

        <p className="mt-1 text-xs text-slate-500">
          Ranked by aggregated mean absolute SHAP importance.
        </p>

        <div className="mt-6 space-y-5">
          {topFeatures.map((feature, index) => {
            const percentage = highestFeature
              ? (feature.importance / highestFeature.importance) * 100
              : 0

            return (
              <div key={feature.feature}>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="text-xs tabular-nums text-slate-600">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="text-sm font-medium text-slate-200">
                      {feature.feature}
                    </span>
                  </div>

                  <span className="text-xs tabular-nums text-slate-400">
                    {feature.importance.toFixed(5)}
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-indigo-400 transition-all duration-500"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* INDIVIDUAL CUSTOMER EXPLAINABILITY */}

      <section className="space-y-6">

        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-indigo-400">
            <UserRound size={15} />
            Individual Intelligence
          </div>

          <h3 className="text-xl font-semibold text-white">
            Customer-level Explanation
          </h3>

          <p className="mt-2 text-sm text-slate-400">
            Discover why the model assigned a particular customer their churn score.
          </p>
        </div>

        {/* SEARCH AND FILTER */}

        <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-6">

          <div className="grid gap-5 md:grid-cols-2">

            <form onSubmit={handleSearch}>
              <label
                htmlFor="customer-search"
                className="mb-3 block text-sm font-medium text-slate-300"
              >
                Search customer ID
              </label>

              <div className="flex gap-2">
                <input
                  id="customer-search"
                  type="text"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="e.g. 7590-VHVEG"
                  className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080B12] px-4 py-3 text-sm text-white outline-none focus:border-indigo-400"
                />

                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-3 text-sm font-medium text-white hover:bg-indigo-400"
                >
                  <Search size={16} />
                  Search
                </button>
              </div>
            </form>

            <div>
              <label
                htmlFor="risk-filter"
                className="mb-3 block text-sm font-medium text-slate-300"
              >
                Filter by risk level
              </label>

              <select
                id="risk-filter"
                value={riskFilter}
                onChange={(event) => handleRiskFilter(event.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#080B12] px-4 py-3 text-sm text-white outline-none focus:border-indigo-400"
              >
                <option value="">All risk levels</option>
                <option value="High">High risk</option>
                <option value="Medium">Medium risk</option>
                <option value="Low">Low risk</option>
              </select>
            </div>

          </div>

          <div className="mt-6">
            <label
              htmlFor="customer-select"
              className="mb-3 block text-sm font-medium text-slate-300"
            >
              Select customer
            </label>

            <select
              id="customer-select"
              value={selectedCustomerId}
              onChange={(event) => setSelectedCustomerId(event.target.value)}
              disabled={customerListLoading || customers.length === 0}
              className="w-full rounded-lg border border-white/10 bg-[#080B12] px-4 py-3 text-sm text-white outline-none focus:border-indigo-400 disabled:opacity-50"
            >
              {customers.length === 0 && (
                <option value="">No customers found</option>
              )}

              {customers.map((customer) => (
                <option
                  key={customer.customer_id}
                  value={customer.customer_id}
                >
                  {customer.external_id} — Customer #{customer.customer_id} · {customer.risk_level} · {Number(customer.churn_probability).toFixed(2)}%
                </option>
              ))}
            </select>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">

            <p className="text-xs text-slate-500">
              {customerListLoading
                ? 'Loading customers...'
                : `Showing ${customers.length} of ${totalCustomers.toLocaleString()} matching customers`}
            </p>

            <div className="flex items-center gap-3">

              <button
                disabled={page <= 1 || customerListLoading}
                onClick={() => setPage((current) => current - 1)}
                className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/[0.05] disabled:cursor-not-allowed disabled:opacity-30"
                aria-label="Previous page"
              >
                <ChevronLeft size={17} />
              </button>

              <span className="text-xs tabular-nums text-slate-400">
                Page {totalPages === 0 ? 0 : page} of {totalPages}
              </span>

              <button
                disabled={page >= totalPages || customerListLoading}
                onClick={() => setPage((current) => current + 1)}
                className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/[0.05] disabled:cursor-not-allowed disabled:opacity-30"
                aria-label="Next page"
              >
                <ChevronRight size={17} />
              </button>

            </div>
          </div>

          {customerError && (
            <p className="mt-4 text-sm text-red-400">
              {customerError}
            </p>
          )}

        </div>

        {/* CUSTOMER EXPLANATION */}

        {customerLoading ? (
          <div className="flex min-h-[250px] items-center justify-center rounded-xl border border-white/[0.07] bg-[#0D121D]">
            <div className="text-center">
              <LoaderCircle
                className="mx-auto animate-spin text-indigo-400"
                size={28}
              />
              <p className="mt-3 text-sm text-slate-400">
                Calculating customer SHAP contributions...
              </p>
            </div>
          </div>

        ) : customerError ? (
          <div className="rounded-xl border border-red-500/20 bg-red-500/[0.05] p-5 text-sm text-red-400">
            {customerError}
          </div>

        ) : customerExplanation ? (

          <>

            {/* RISK SUMMARY */}

            <div className="grid gap-4 md:grid-cols-3">

              <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
                <p className="text-xs text-slate-500">Customer ID</p>
                <h4 className="mt-3 text-lg font-semibold text-white">
                  {customerExplanation.external_id}
                </h4>
                <p className="mt-1 text-xs text-slate-500">
                  Database ID #{customerExplanation.customer_id}
                </p>
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
                <p className="text-xs text-slate-500">
                  Predicted churn probability
                </p>
                <h4 className="mt-3 text-3xl font-bold tabular-nums text-white">
                  {customerExplanation.churn_probability.toFixed(2)}%
                </h4>
                <p className="mt-1 text-xs text-slate-500">
                  Current model prediction
                </p>
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
                <p className="text-xs text-slate-500">Risk classification</p>
                <h4
                  className={`mt-3 text-2xl font-bold ${
                    customerExplanation.risk_level === 'High'
                      ? 'text-red-400'
                      : customerExplanation.risk_level === 'Medium'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                  }`}
                >
                  {customerExplanation.risk_level}
                </h4>
                <p className="mt-1 text-xs text-slate-500">
                  {customerExplanation.model_name}
                </p>
              </div>

            </div>

            {/* CUSTOMER PROFILE */}

            <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-6">

              <h4 className="text-base font-semibold text-white">
                Customer Profile
              </h4>

              <div className="mt-5 grid grid-cols-2 gap-5 md:grid-cols-3">

                {[
                  [
                    'Tenure',
                    `${customerExplanation.customer_features.tenure} ${
                      customerExplanation.customer_features.tenure === 1
                        ? 'month'
                        : 'months'
                    }`,
                  ],
                  [
                    'Monthly Charges',
                    `$${customerExplanation.customer_features.MonthlyCharges.toFixed(2)}`,
                  ],
                  [
                    'Total Charges',
                    `$${customerExplanation.customer_features.TotalCharges.toFixed(2)}`,
                  ],
                  ['Contract', customerExplanation.customer_features.Contract],
                  ['Internet Service', customerExplanation.customer_features.InternetService],
                  ['Payment Method', customerExplanation.customer_features.PaymentMethod],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="mt-2 text-sm font-medium text-slate-200">
                      {value}
                    </p>
                  </div>
                ))}

              </div>
            </div>

            {/* SHAP CONTRIBUTION CHART */}

            <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-7">

              <div>
                <h4 className="text-lg font-semibold text-white">
                  Individual SHAP Contributions
                </h4>
                <p className="mt-1 text-xs text-slate-500">
                  How each feature influences this customer's model prediction.
                </p>
              </div>

              <div className="mt-7 h-[340px] w-full">

                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={customerChartData}
                    layout="vertical"
                    margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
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
                      width={125}
                      tick={{ fill: '#cbd5e1', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />

                    <ReferenceLine x={0} stroke="#64748b" />

                    <Tooltip
                      cursor={{ fill: '#ffffff', fillOpacity: 0.04 }}
                      contentStyle={{
                        backgroundColor: '#111827',
                        border: '1px solid #334155',
                        borderRadius: '10px',
                        color: '#fff',
                      }}
                      formatter={(value, _name, props) => [
                        Number(value).toFixed(6),
                        props.payload.direction === 'increases_churn'
                          ? 'Pushes towards churn'
                          : 'Pushes away from churn',
                      ]}
                      labelFormatter={(label, items) => {
                        const item = items[0]?.payload
                        return `${label}: ${item?.value ?? 'N/A'}`
                      }}
                    />

                    <Bar
                      dataKey="shap_value"
                      radius={[4, 4, 4, 4]}
                      barSize={22}
                    >
                      {customerChartData.map((item, index) => (
                        <Cell
                          key={`${item.feature}-${index}`}
                          fill={
                            item.direction === 'increases_churn'
                              ? '#EF6464'
                              : '#20A477'
                          }
                        />
                      ))}
                    </Bar>

                  </BarChart>
                </ResponsiveContainer>

              </div>

              <div className="mt-5 flex flex-wrap gap-5 text-xs text-slate-400">

                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#EF6464]" />
                  Pushes towards churn
                </div>

                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#20A477]" />
                  Pushes away from churn
                </div>

              </div>
            </div>

            {/* CONTRIBUTION BREAKDOWN */}

            <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 md:p-7">

              <h4 className="text-lg font-semibold text-white">
                Contribution Breakdown
              </h4>

              <div className="mt-5 divide-y divide-white/[0.06]">

                {customerExplanation.contributions.map((item) => (
                  <div
                    key={item.feature}
                    className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center"
                  >

                    <div>
                      <p className="text-sm font-medium text-white">
                        {item.feature}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Customer value: {item.value ?? 'N/A'}
                      </p>
                    </div>

                    <div className="text-left sm:text-right">

                      <p
                        className={`text-sm font-semibold tabular-nums ${
                          item.direction === 'increases_churn'
                            ? 'text-red-400'
                            : 'text-emerald-400'
                        }`}
                      >
                        {item.shap_value > 0 ? '+' : ''}
                        {item.shap_value.toFixed(6)}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {item.direction === 'increases_churn'
                          ? 'Increases churn prediction'
                          : 'Decreases churn prediction'}
                      </p>

                    </div>
                  </div>
                ))}

              </div>
            </div>

            {/* INTERPRETATION */}

            <div className="flex items-start gap-3 rounded-xl border border-indigo-400/10 bg-indigo-400/[0.05] p-5">
              <Info size={18} className="mt-0.5 shrink-0 text-indigo-300" />
              <p className="text-xs leading-6 text-slate-400">
                SHAP values explain how individual features contribute to
                the model's output. Positive values push the prediction
                towards churn, while negative values push it away.
                These contributions are not causal effects or guarantees
                of future customer behaviour.
              </p>
            </div>

          </>

        ) : null}

      </section>

    </div>
  )
}

export default Explainability
