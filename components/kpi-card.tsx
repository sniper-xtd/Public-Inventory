import { LucideIcon } from 'lucide-react'

interface KPICardProps {
  icon: LucideIcon
  label: string
  value: string
  change?: string
  changeType?: 'positive' | 'negative'
}

export function KPICard({ icon: Icon, label, value, change, changeType }: KPICardProps) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-md transition-shadow duration-200">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-600 mb-1">{label}</p>
          <h3 className="font-bold text-3xl text-gray-900">{value}</h3>
          {change && (
            <p className={`text-xs mt-2 font-medium ${
              changeType === 'positive' ? 'text-emerald-600' : 'text-red-600'
            }`}>
              {changeType === 'positive' ? '↑' : '↓'} {change}
            </p>
          )}
        </div>
        <div className="w-12 h-12 rounded-lg bg-emerald-100 border border-emerald-300 flex items-center justify-center flex-shrink-0">
          <Icon className="w-6 h-6 text-emerald-600" />
        </div>
      </div>
    </div>
  )
}
