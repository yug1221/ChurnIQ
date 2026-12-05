
import { useEffect, useState } from 'react'
import {
  Search,
  UserRound,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
  AlertTriangle,
  Activity,
  CalendarDays,
  CreditCard,
  Wifi,
  Wallet,
  BrainCircuit,
  ArrowUpRight,
  Clock3,
} from 'lucide-react'

import {
  getCustomers,
  getCustomerProfile,
  type Customer,
  type CustomerProfileResponse,
} from '../services/customerService'

import { useDataset } from '../context/DatasetContext'

export default function Customer360() {
  const { activeDatasetId } = useDataset()

  const [customers, setCustomers] = useState<Customer[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [profile, setProfile] = useState<CustomerProfileResponse | null>(null)

  const [search, setSearch] = useState('')
  const [loadingCustomers, setLoadingCustomers] = useState(true)
  const [loadingProfile, setLoadingProfile] = useState(false)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  // Reset the selected customer whenever the active dataset changes.
  useEffect(() => {
    setSelectedId(null)
    setProfile(null)
    setCustomers([])
    setSearch('')
    setError('')
  }, [activeDatasetId])

  // Load customers from the currently active dataset.
  useEffect(() => {
    let active = true

    const loadCustomers = async () => {
      try {
        setLoadingCustomers(true)
        setError('')

        const result = await getCustomers({
          dataset_id: activeDatasetId,
          page: 1,
          page_size: 100,
          search: search.trim() || undefined,
        })

        if (!active) return

        setCustomers(result.customers)

        if (result.customers.length > 0) {
          setSelectedId((currentId) => {
            const currentExists = result.customers.some(
              (customer) => customer.id === currentId
            )

            return currentExists
              ? currentId
              : result.customers[0].id
          })
        } else {
          setSelectedId(null)
          setProfile(null)
        }
      } catch (err) {
        console.error('Customer loading failed:', err)

        if (active) {
          setCustomers([])
          setSelectedId(null)
          setProfile(null)
          setError(
            'Unable to load customers. Check the backend and selected dataset.'
          )
        }
      } finally {
        if (active) {
          setLoadingCustomers(false)
        }
      }
    }

    void loadCustomers()

    return () => {
      active = false
    }
  }, [activeDatasetId, search, refreshKey])

  // Load the selected customer's full profile.
  useEffect(() => {
    if (selectedId === null) {
      setProfile(null)
      setLoadingProfile(false)
      return
    }

    let active = true

    const loadProfile = async () => {
      try {
        setLoadingProfile(true)
        setProfile(null)
        setError('')

        const result = await getCustomerProfile(selectedId)

        if (active) {
          setProfile(result)
        }
      } catch (err) {
        console.error('Customer profile loading failed:', err)

        if (active) {
          setProfile(null)
          setError('Unable to load this customer profile.')
        }
      } finally {
        if (active) {
          setLoadingProfile(false)
        }
      }
    }

    void loadProfile()

    return () => {
      active = false
    }
  }, [selectedId, refreshKey])

  const customer = profile?.customer
  const prediction = profile?.prediction

  const formatCurrency = (value: number | null) => {
    if (value === null) return '—'

    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    }).format(value)
  }

  const formatDate = (value: string) => {
    return new Date(value).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  }

  const riskColor =
    prediction?.risk_level === 'High'
      ? 'text-red-400'
      : prediction?.risk_level === 'Medium'
        ? 'text-amber-400'
        : 'text-emerald-400'

  const riskBackground =
    prediction?.risk_level === 'High'
      ? 'border-red-500/20 bg-red-500/10'
      : prediction?.risk_level === 'Medium'
        ? 'border-amber-500/20 bg-amber-500/10'
        : 'border-emerald-500/20 bg-emerald-500/10'

  return (
    <div className="space-y-7">

      {/* HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-violet-400">
            <UserRound size={15} />
            Customer Intelligence
          </div>

          <h1 className="text-3xl font-semibold tracking-tight text-white">
            Customer 360
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Explore individual customer profiles and their churn predictions.
          </p>

          <p className="mt-2 text-xs text-violet-400">
            Currently viewing Dataset #{activeDatasetId}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setRefreshKey((value) => value + 1)}
          disabled={loadingCustomers || loadingProfile}
          className="flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-slate-300 hover:bg-white/[0.08] disabled:opacity-50"
        >
          <RefreshCw
            size={15}
            className={loadingCustomers || loadingProfile ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </div>

      {/* CUSTOMER SELECTOR */}
      <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
        <label className="mb-3 block text-sm font-medium text-slate-300">
          Select a customer
        </label>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by customer ID..."
              className="w-full rounded-lg border border-white/10 bg-[#080B12] py-3 pl-10 pr-4 text-sm text-white outline-none placeholder:text-slate-600 focus:border-violet-500/50"
            />
          </div>

          <select
            value={selectedId ?? ''}
            onChange={(event) => {
              const value = event.target.value
              setSelectedId(value ? Number(value) : null)
            }}
            disabled={loadingCustomers || customers.length === 0}
            className="min-w-64 rounded-lg border border-white/10 bg-[#080B12] px-4 py-3 text-sm text-slate-300 outline-none focus:border-violet-500/50"
          >
            {customers.length === 0 && (
              <option value="">No customers found</option>
            )}

            {customers.map((item) => (
              <option key={item.id} value={item.id}>
                {item.external_id}
              </option>
            ))}
          </select>
        </div>

        <p className="mt-3 text-xs text-slate-500">
          {loadingCustomers
            ? 'Loading customer records...'
            : `${customers.length} matching customers loaded. Search to find a customer.`}
        </p>
      </section>

      {/* ERROR */}
      {error && (
        <div className="flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-400">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {/* PROFILE CONTENT */}
      {loadingProfile ? (
        <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-16 text-center text-sm text-slate-400">
          Loading customer intelligence profile...
        </div>
      ) : customer ? (
        <>
          {/* CUSTOMER IDENTITY */}
          <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-6">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-violet-500/10 text-violet-400">
                  <UserRound size={27} />
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wider text-slate-500">
                    Customer profile
                  </p>

                  <h2 className="mt-1 text-2xl font-semibold text-white">
                    {customer.external_id}
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Customer ID #{customer.id} · Dataset #{customer.dataset_id}
                  </p>
                </div>
              </div>

              {prediction ? (
                <div className={`rounded-xl border px-5 py-3 ${riskBackground}`}>
                  <p className="text-xs text-slate-400">
                    Current churn risk
                  </p>

                  <p className={`mt-1 text-lg font-semibold ${riskColor}`}>
                    {prediction.risk_level} Risk
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-700 px-5 py-3">
                  <p className="text-sm text-slate-400">
                    No prediction available
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* CHURN PROBABILITY */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 lg:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-400">
                    Predicted Churn Probability
                  </p>

                  <p className="mt-3 text-4xl font-semibold text-white">
                    {prediction
                      ? `${prediction.churn_probability.toFixed(2)}%`
                      : '—'}
                  </p>
                </div>

                <div className="rounded-xl bg-violet-500/10 p-3 text-violet-400">
                  <Activity size={24} />
                </div>
              </div>

              {prediction && (
                <>
                  <div className="mt-6 h-3 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        prediction.risk_level === 'High'
                          ? 'bg-red-400'
                          : prediction.risk_level === 'Medium'
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(0, prediction.churn_probability)
                        )}%`,
                      }}
                    />
                  </div>

                  <div className="mt-2 flex justify-between text-xs text-slate-500">
                    <span>0% probability</span>
                    <span>100% probability</span>
                  </div>
                </>
              )}

              <p className="mt-5 text-xs leading-5 text-slate-500">
                This is the probability estimated by the trained machine-learning model,
                not a guarantee that the customer will leave.
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
              <div className="flex items-center gap-2 text-slate-400">
                {customer.churned ? (
                  <AlertTriangle size={18} className="text-red-400" />
                ) : (
                  <ShieldCheck size={18} className="text-emerald-400" />
                )}

                <p className="text-sm">Historical churn status</p>
              </div>

              <p
                className={`mt-5 text-2xl font-semibold ${
                  customer.churned
                    ? 'text-red-400'
                    : 'text-emerald-400'
                }`}
              >
                {customer.churned === true
                  ? 'Churned'
                  : customer.churned === false
                    ? 'Retained'
                    : 'Unknown'}
              </p>

              <p className="mt-2 text-xs leading-5 text-slate-500">
                Actual outcome recorded in the historical dataset.
              </p>
            </div>
          </section>

          {/* CUSTOMER INFORMATION */}
          <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
            <div className="mb-5">
              <h3 className="font-semibold text-white">
                Customer Information
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                Customer attributes retrieved from PostgreSQL.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <InfoCard
                icon={<CalendarDays size={18} />}
                label="Customer Tenure"
                value={
                  customer.tenure_months === null
                    ? '—'
                    : `${customer.tenure_months} months`
                }
              />

              <InfoCard
                icon={<Wallet size={18} />}
                label="Monthly Charges"
                value={formatCurrency(customer.monthly_charges)}
              />

              <InfoCard
                icon={<CreditCard size={18} />}
                label="Total Charges"
                value={formatCurrency(customer.total_charges)}
              />

              <InfoCard
                icon={<Activity size={18} />}
                label="Contract Type"
                value={customer.contract_type ?? '—'}
              />

              <InfoCard
                icon={<Wifi size={18} />}
                label="Internet Service"
                value={customer.internet_service ?? '—'}
              />

              <InfoCard
                icon={<Wallet size={18} />}
                label="Payment Method"
                value={customer.payment_method ?? '—'}
              />
            </div>
          </section>

          {/* PREDICTION DETAILS */}
          <section className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5">
            <div className="mb-5 flex items-center gap-2">
              <BrainCircuit size={19} className="text-violet-400" />

              <div>
                <h3 className="font-semibold text-white">
                  Prediction Details
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  Information about the saved machine-learning prediction.
                </p>
              </div>
            </div>

            {prediction ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <InfoCard
                  icon={<ArrowUpRight size={18} />}
                  label="Prediction ID"
                  value={`#${prediction.prediction_id}`}
                />

                <InfoCard
                  icon={<BrainCircuit size={18} />}
                  label="Model Version ID"
                  value={
                    prediction.model_version_id === null
                      ? '—'
                      : `#${prediction.model_version_id}`
                  }
                />

                <InfoCard
                  icon={<Clock3 size={18} />}
                  label="Prediction Generated"
                  value={formatDate(prediction.predicted_at)}
                />

                <InfoCard
                  icon={<ShieldCheck size={18} />}
                  label="Risk Classification"
                  value={`${prediction.risk_level} Risk`}
                />
              </div>
            ) : (
              <p className="rounded-lg border border-white/[0.06] p-5 text-sm text-slate-500">
                No saved prediction is available for this customer.
              </p>
            )}
          </section>

          {/* EXPLAINABILITY NOTE */}
          <section className="rounded-xl border border-violet-500/10 bg-violet-500/[0.04] p-5">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-violet-500/10 p-3 text-violet-400">
                <BrainCircuit size={21} />
              </div>

              <div>
                <h3 className="text-sm font-semibold text-white">
                  Explainable AI
                </h3>

                <p className="mt-2 text-xs leading-6 text-slate-400">
                  The current profile displays the model's saved churn prediction.
                  Detailed feature-level explanations have not yet been generated.
                  We will integrate SHAP to identify which input features contributed
                  to an individual prediction.
                </p>
              </div>
            </div>
          </section>
        </>
      ) : !error && !loadingCustomers ? (
        <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-14 text-center">
          <UserRound className="mx-auto text-slate-600" size={30} />

          <p className="mt-4 text-sm text-slate-400">
            Select a customer to view their intelligence profile.
          </p>
        </div>
      ) : null}
    </div>
  )
}

function InfoCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-[#080B12]/60 p-4">
      <div className="flex items-center gap-2 text-slate-500">
        {icon}
        <span className="text-xs">{label}</span>
      </div>

      <p className="mt-3 break-words text-sm font-medium text-white">
        {value}
      </p>
    </div>
  )
}
