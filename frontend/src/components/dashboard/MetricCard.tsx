import type { LucideIcon } from 'lucide-react'

interface MetricCardProps {
  label: string
  icon: LucideIcon
  value?: string
  description?: string
}

function MetricCard({
  label,
  icon: Icon,
  value = '—',
  description = 'Awaiting customer data',
}: MetricCardProps) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-5 transition duration-200 hover:border-indigo-400/20">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-400">{label}</p>
        <Icon size={17} className="text-indigo-400" />
      </div>

      <p className="mt-5 break-words text-3xl font-semibold text-slate-300">
        {value}
      </p>

      <p className="mt-2 text-[11px] text-slate-600">{description}</p>
    </div>
  )
}

export default MetricCard
