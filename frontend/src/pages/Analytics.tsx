
import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  Users,
  UserMinus,
  UserCheck,
  TrendingUp,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import {
  getAnalytics,
  type AnalyticsResponse,
} from "../services/analyticsService";

const COLORS = {
  churned: "#F87171",
  retained: "#34D399",
  blue: "#60A5FA",
  purple: "#A78BFA",
};

const cardStyle =
  "rounded-xl border border-slate-800 bg-slate-900 p-5";

export default function Analytics() {
  const [analytics, setAnalytics] =
    useState<AnalyticsResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const fetchAnalytics = async () => {
      setLoading(true);
      setError("");

      try {
        const result = await getAnalytics(1);

        if (!cancelled) {
          setAnalytics(result);
        }
      } catch (err) {
        console.error("Analytics fetch failed:", err);

        if (!cancelled) {
          setError(
            "Unable to load analytics. Check that the backend is running."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchAnalytics();

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const overview = analytics?.overview;

  const churnDistribution = overview
    ? [
        {
          name: "Retained",
          value: overview.retained_customers,
        },
        {
          name: "Churned",
          value: overview.churned_customers,
        },
      ]
    : [];

  const formatNumber = (value: number) =>
    value.toLocaleString("en-IN");

  const formatUSD = (value: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    }).format(value);

  if (loading && !analytics) {
    return (
      <div className="flex min-h-[350px] items-center justify-center text-slate-400">
        <RefreshCw className="mr-3 animate-spin" size={20} />
        Loading customer analytics...
      </div>
    );
  }

  if (error && !analytics) {
    return (
      <div className="rounded-xl border border-red-900 bg-red-950/40 p-5 text-red-300">
        <AlertCircle className="mb-2" size={22} />
        {error}
        <button
          onClick={() => setRefreshKey((key) => key + 1)}
          className="mt-4 block text-sm underline"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!analytics || !overview) return null;

  return (
    <div className="space-y-6 text-slate-100">

      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Customer Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Understand customer behaviour and churn patterns.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Dataset: {analytics.dataset_filename}
          </p>
        </div>

        <button
          onClick={() => setRefreshKey((key) => key + 1)}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-900 bg-red-950/40 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <div className={cardStyle}>
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">Total Customers</p>
            <Users className="text-blue-400" size={21} />
          </div>
          <h2 className="mt-4 text-3xl font-bold">
            {formatNumber(overview.total_customers)}
          </h2>
          <p className="mt-2 text-xs text-slate-500">
            Customers in the selected dataset
          </p>
        </div>

        <div className={cardStyle}>
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">Churned Customers</p>
            <UserMinus className="text-red-400" size={21} />
          </div>
          <h2 className="mt-4 text-3xl font-bold">
            {formatNumber(overview.churned_customers)}
          </h2>
          <p className="mt-2 text-xs text-red-400">
            {overview.churn_rate}% churn rate
          </p>
        </div>

        <div className={cardStyle}>
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">Retained Customers</p>
            <UserCheck className="text-emerald-400" size={21} />
          </div>
          <h2 className="mt-4 text-3xl font-bold">
            {formatNumber(overview.retained_customers)}
          </h2>
          <p className="mt-2 text-xs text-emerald-400">
            {overview.total_customers > 0
              ? (
                  (overview.retained_customers /
                    overview.total_customers) *
                  100
                ).toFixed(2)
              : "0.00"}% retained
          </p>
        </div>

        <div className={cardStyle}>
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">Average Monthly Charges</p>
            <TrendingUp className="text-purple-400" size={21} />
          </div>
          <h2 className="mt-4 text-3xl font-bold">
            {formatUSD(overview.average_monthly_charges)}
          </h2>
          <p className="mt-2 text-xs text-slate-500">
            Average customer monthly charges
          </p>
        </div>

      </div>

      {/* Secondary metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className={cardStyle}>
          <p className="text-sm text-slate-400">
            Average Customer Tenure
          </p>
          <h2 className="mt-3 text-2xl font-bold">
            {overview.average_tenure_months.toFixed(2)} months
          </h2>
        </div>

        <div className={cardStyle}>
          <p className="text-sm text-slate-400">
            Customers with Unknown Churn Status
          </p>
          <h2 className="mt-3 text-2xl font-bold">
            {formatNumber(overview.unknown_customers)}
          </h2>
        </div>
      </div>

      {/* Churn distribution and contract analysis */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">

        <div className={cardStyle}>
          <h3 className="font-semibold">Customer Churn Distribution</h3>
          <p className="mt-1 text-xs text-slate-500">
            Retained versus churned customers
          </p>

          <div className="mt-5 h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={churnDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="48%"
                  innerRadius={75}
                  outerRadius={110}
                  paddingAngle={4}
                  label={({ name, percent }) =>
                    `${name} ${((percent ?? 0) * 100).toFixed(1)}%`
                  }
                >
                  {churnDistribution.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={
                        entry.name === "Churned"
                          ? COLORS.churned
                          : COLORS.retained
                      }
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0F172A",
                    border: "1px solid #334155",
                    borderRadius: "10px",
                    color: "#F8FAFC",
                  }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={cardStyle}>
          <h3 className="font-semibold">Churn by Contract Type</h3>
          <p className="mt-1 text-xs text-slate-500">
            Compare churned and retained customers
          </p>

          <div className="mt-5 h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.contract_analysis}
                margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#273449"
                />
                <XAxis
                  dataKey="contract_type"
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0F172A",
                    border: "1px solid #334155",
                    borderRadius: "10px",
                    color: "#F8FAFC",
                  }}
                />
                <Legend />
                <Bar
                  dataKey="retained"
                  name="Retained"
                  fill={COLORS.retained}
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="churned"
                  name="Churned"
                  fill={COLORS.churned}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* Payment analysis */}
      <div className={cardStyle}>
        <h3 className="font-semibold">Churn by Payment Method</h3>
        <p className="mt-1 text-xs text-slate-500">
          Customer distribution across payment methods
        </p>

        <div className="mt-5 h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={analytics.payment_analysis}
              layout="vertical"
              margin={{ top: 5, right: 20, left: 25, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#273449"
              />
              <XAxis
                type="number"
                tick={{ fill: "#94A3B8", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="payment_method"
                width={155}
                tick={{ fill: "#94A3B8", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0F172A",
                  border: "1px solid #334155",
                  borderRadius: "10px",
                  color: "#F8FAFC",
                }}
              />
              <Legend />
              <Bar
                dataKey="retained"
                name="Retained"
                stackId="customers"
                fill={COLORS.retained}
              />
              <Bar
                dataKey="churned"
                name="Churned"
                stackId="customers"
                fill={COLORS.churned}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tenure analysis */}
      <div className={cardStyle}>
        <h3 className="font-semibold">Churn by Customer Tenure</h3>
        <p className="mt-1 text-xs text-slate-500">
          Customer retention patterns across tenure ranges
        </p>

        <div className="mt-5 h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={analytics.tenure_analysis}
              margin={{ top: 10, right: 15, left: 0, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#273449"
              />
              <XAxis
                dataKey="tenure_range"
                tick={{ fill: "#94A3B8", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "#94A3B8", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0F172A",
                  border: "1px solid #334155",
                  borderRadius: "10px",
                  color: "#F8FAFC",
                }}
              />
              <Legend />
              <Bar
                dataKey="retained"
                name="Retained"
                fill={COLORS.retained}
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="churned"
                name="Churned"
                fill={COLORS.churned}
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <p className="text-xs text-slate-500">
        All metrics and charts are calculated from the selected dataset.
        These are descriptive analytics, not causal estimates.
      </p>

    </div>
  );
}
