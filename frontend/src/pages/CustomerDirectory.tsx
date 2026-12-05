
import { useEffect, useState } from 'react'
import {
  Search,
  Users,
  UserCheck,
  UserX,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  AlertCircle,
} from 'lucide-react'

import {
  getCustomers,
  type Customer,
  type CustomerResponse,
} from '../services/customerService'

import { useDataset } from '../context/DatasetContext'

export default function CustomerDirectory() {
  const { activeDatasetId } = useDataset()

  const [customers, setCustomers] = useState<Customer[]>([])
  const [data, setData] = useState<CustomerResponse | null>(null)

  const [search, setSearch] = useState('')
  const [churned, setChurned] = useState('')
  const [contractType, setContractType] = useState('')

  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  // Reset pagination when the active dataset changes.
  useEffect(() => {
    setPage(1)
  }, [activeDatasetId])

  // Fetch customers from the currently active dataset.
  useEffect(() => {
    let cancelled = false

    const fetchCustomers = async () => {
      setLoading(true)
      setError('')

      try {
        const result = await getCustomers({
          dataset_id: activeDatasetId,
          search: search.trim() || undefined,
          churned:
            churned === ''
              ? undefined
              : churned === 'true',
          contract_type: contractType || undefined,
          page,
          page_size: 20,
        })

        if (!cancelled) {
          setData(result)
          setCustomers(result.customers)
        }
      } catch (err) {
        console.error('Customer fetch failed:', err)

        if (!cancelled) {
          setData(null)
          setCustomers([])
          setError(
            'Unable to load customers. Check that the backend is running and that the selected dataset has been imported.',
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void fetchCustomers()

    return () => {
      cancelled = true
    }
  }, [
    activeDatasetId,
    search,
    churned,
    contractType,
    page,
    refreshKey,
  ])

  const resetFilters = () => {
    setSearch('')
    setChurned('')
    setContractType('')
    setPage(1)
  }

  const formatCurrency = (value: number | null) => {
    if (value === null) return '—'

    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    }).format(value)
  }

  return (
    <div className="space-y-6 text-slate-100">

      {/* Page heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Customer Directory
          </h1>

          <p className="mt-1 text-sm text-slate-400">
            Explore, search and manage your telecom customer records.
          </p>

          <p className="mt-2 text-xs text-blue-400">
            Currently viewing Dataset #{activeDatasetId}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setRefreshKey((current) => current + 1)}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-400">
              Total customers
            </span>
            <Users className="text-blue-400" size={20} />
          </div>

          <p className="mt-3 text-2xl font-bold">
            {data?.total_customers.toLocaleString('en-IN') ?? '—'}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Matching current filters
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-400">
              Customers on this page
            </span>
            <UserCheck className="text-emerald-400" size={20} />
          </div>

          <p className="mt-3 text-2xl font-bold">
            {customers.length}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Records currently displayed
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-400">
              Current page
            </span>
            <UserX className="text-violet-400" size={20} />
          </div>

          <p className="mt-3 text-2xl font-bold">
            {data ? `${data.page} / ${data.total_pages}` : '—'}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            20 records per page
          </p>
        </div>

      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">

          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            />

            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              placeholder="Search customer ID..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={churned}
            onChange={(event) => {
              setChurned(event.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
          >
            <option value="">All churn statuses</option>
            <option value="true">Churned</option>
            <option value="false">Retained</option>
          </select>

          <select
            value={contractType}
            onChange={(event) => {
              setContractType(event.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
          >
            <option value="">All contract types</option>
            <option value="Month-to-month">Month-to-month</option>
            <option value="One year">One year</option>
            <option value="Two year">Two year</option>
          </select>

        </div>

        <button
          type="button"
          onClick={resetFilters}
          className="mt-3 text-xs text-blue-400 hover:text-blue-300"
        >
          Clear all filters
        </button>
      </div>

      {/* Error state */}
      {error && (
        <div className="flex items-center gap-3 rounded-lg border border-red-900 bg-red-950/40 p-4 text-sm text-red-300">
          <AlertCircle size={19} />
          {error}
        </div>
      )}

      {/* Customer table */}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">

        <div className="border-b border-slate-800 px-5 py-4">
          <h2 className="font-semibold">Customer Records</h2>

          <p className="mt-1 text-xs text-slate-500">
            Live data from ChurnIQ PostgreSQL database · Dataset #{activeDatasetId}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">

            <thead className="bg-slate-950 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-4">Customer ID</th>
                <th className="px-5 py-4">Tenure</th>
                <th className="px-5 py-4">Monthly Charges</th>
                <th className="px-5 py-4">Contract</th>
                <th className="px-5 py-4">Payment Method</th>
                <th className="px-5 py-4">Churn Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800">

              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-slate-400"
                  >
                    Loading customer records...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-slate-400"
                  >
                    No customers found.
                  </td>
                </tr>
              ) : (
                customers.map((customer) => (
                  <tr
                    key={customer.id}
                    className="transition hover:bg-slate-800/50"
                  >
                    <td className="px-5 py-4 font-medium text-white">
                      {customer.external_id}
                    </td>

                    <td className="px-5 py-4 text-slate-300">
                      {customer.tenure_months ?? '—'} months
                    </td>

                    <td className="px-5 py-4 text-slate-300">
                      {formatCurrency(customer.monthly_charges)}
                    </td>

                    <td className="px-5 py-4 text-slate-300">
                      {customer.contract_type ?? '—'}
                    </td>

                    <td className="px-5 py-4 text-slate-300">
                      {customer.payment_method ?? '—'}
                    </td>

                    <td className="px-5 py-4">
                      {customer.churned === true ? (
                        <span className="rounded-full border border-red-800 bg-red-950 px-3 py-1 text-xs font-medium text-red-400">
                          Churned
                        </span>
                      ) : customer.churned === false ? (
                        <span className="rounded-full border border-emerald-800 bg-emerald-950 px-3 py-1 text-xs font-medium text-emerald-400">
                          Retained
                        </span>
                      ) : (
                        <span className="text-slate-500">Unknown</span>
                      )}
                    </td>
                  </tr>
                ))
              )}

            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col gap-3 border-t border-slate-800 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">

          <p className="text-xs text-slate-400">
            Showing {customers.length} records
            {data
              ? ` · ${data.total_customers.toLocaleString('en-IN')} matching customers`
              : ''}
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={!data || page <= 1 || loading}
              onClick={() => setPage((current) => current - 1)}
              className="flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40 hover:bg-slate-800"
            >
              <ChevronLeft size={15} />
              Previous
            </button>

            <span className="text-xs text-slate-400">
              Page {data?.page ?? 1} of {data?.total_pages ?? 1}
            </span>

            <button
              type="button"
              disabled={!data || page >= data.total_pages || loading}
              onClick={() => setPage((current) => current + 1)}
              className="flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40 hover:bg-slate-800"
            >
              Next
              <ChevronRight size={15} />
            </button>
          </div>

        </div>

      </div>

    </div>
  )
}
