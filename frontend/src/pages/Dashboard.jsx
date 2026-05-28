import { useQuery } from '@tanstack/react-query'
import { Activity, AlertCircle, FileCheck, CheckCircle2, BarChart3, Database } from 'lucide-react'
import api from '../lib/api'
import { cn } from '../lib/utils'

const StatCard = ({ title, value, icon: Icon, highlight }) => (
  <div className={cn(
    "bg-zinc-950 border p-5 flex flex-col justify-between transition-colors",
    highlight ? "border-orange-500/50" : "border-zinc-800"
  )}>
    <div className="flex items-center justify-between mb-8">
      <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest">{title}</h3>
      <Icon className={cn("w-4 h-4", highlight ? "text-orange-500" : "text-zinc-600")} />
    </div>
    <div className={cn(
      "text-4xl font-bold mono-data tracking-tight",
      highlight ? "text-orange-500" : "text-zinc-100"
    )}>
      {value}
    </div>
  </div>
)

export default function Dashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['summary'],
    queryFn: async () => {
      const res = await api.get('/records/summary/')
      return res.data
    }
  })

  return (
    <div className="h-full overflow-y-auto custom-scrollbar p-8">
      <div className="space-y-8 max-w-7xl mx-auto">
      <header className="flex justify-between items-end border-b border-zinc-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold font-display text-zinc-100 uppercase tracking-wide mb-1">Platform Overview</h1>
          <p className="text-sm text-zinc-500 mono-data">SYS.STATUS: ONLINE | DATA.INGEST: ACTIVE</p>
        </div>
      </header>

      {isLoading ? (
        <div className="h-64 flex items-center justify-center border border-zinc-800 border-dashed">
          <div className="text-zinc-500 mono-data animate-pulse">LOADING_TELEMETRY...</div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard 
              title="Total CO2e (kg)" 
              value={data?.total_co2e_kg?.toLocaleString(undefined, {maximumFractionDigits: 2}) || '0'} 
              icon={BarChart3} 
            />
            <StatCard 
              title="Pending Review" 
              value={data?.pending_count || 0} 
              icon={Activity} 
            />
            <StatCard 
              title="Flagged Issues" 
              value={data?.flagged_count || 0} 
              icon={AlertCircle} 
              highlight={data?.flagged_count > 0}
            />
            <StatCard 
              title="Locked Records" 
              value={(data?.approved_count || 0) + (data?.locked_count || 0)} 
              icon={Database} 
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="col-span-2 border border-zinc-800 bg-zinc-950 p-6">
              <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-6 flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-zinc-600" />
                Emissions by Source
              </h3>
              <div className="space-y-2">
                {Object.entries(data?.by_source || {}).map(([source, stats]) => (
                  <div key={source} className="flex items-center justify-between p-4 border border-zinc-800/50 bg-zinc-900/20 hover:bg-zinc-900/50 transition-colors">
                    <div>
                      <p className="text-sm font-bold text-zinc-300 uppercase tracking-wider">{source}</p>
                      <p className="text-xs text-zinc-500 mono-data mt-1">RECORDS: {stats.count}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-zinc-100 mono-data">
                        {stats.co2e_kg?.toLocaleString(undefined, {maximumFractionDigits: 2})} <span className="text-xs text-zinc-500">kg</span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  )
}
