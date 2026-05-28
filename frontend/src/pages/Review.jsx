import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, CheckCircle2, Ban, Eye, Search, Database, Lock } from 'lucide-react'
import api from '../lib/api'
import { cn } from '../lib/utils'

export default function Review() {
  const queryClient = useQueryClient()
  const [selectedRecord, setSelectedRecord] = useState(null)
  const [filter, setFilter] = useState('FLAGGED')
  
  const { data: records, isLoading } = useQuery({
    queryKey: ['records', filter],
    queryFn: async () => {
      const res = await api.get(`/records/?status=${filter}`)
      return res.data.results || res.data
    }
  })

  const reviewMutation = useMutation({
    mutationFn: async ({ id, action, comment }) => {
      const res = await api.patch(`/records/${id}/review/`, { action, comment })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['records'])
      queryClient.invalidateQueries(['summary'])
      setSelectedRecord(null)
    }
  })

  const handleAction = (id, action) => {
    const comment = action === 'reject' ? prompt("Rejection reason:") : "Reviewed"
    if (action === 'reject' && !comment) return
    reviewMutation.mutate({ id, action, comment })
  }

  return (
    <div className="flex flex-1 h-full min-h-0 gap-6">
      {/* Left List */}
      <div className="w-1/2 flex flex-col bg-zinc-950 border border-zinc-800">
        <div className="p-4 border-b border-zinc-800 bg-zinc-950">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold font-display text-zinc-100 uppercase tracking-widest flex items-center gap-2">
              <Database className="w-4 h-4 text-zinc-500" />
              Data Review Queue
            </h2>
          </div>
          <div className="flex gap-2">
            {['PENDING', 'FLAGGED', 'APPROVED', 'LOCKED'].map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  "px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-colors border",
                  filter === f ? "bg-zinc-100 text-zinc-950 border-zinc-100" : "bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-zinc-300"
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
          {isLoading ? (
            <div className="flex justify-center p-8 text-zinc-500 mono-data animate-pulse">LOADING_QUEUE...</div>
          ) : records?.length === 0 ? (
            <div className="text-center p-8 text-zinc-600 mono-data text-xs">QUEUE_EMPTY</div>
          ) : (
            records?.map(record => (
              <div 
                key={record.id}
                onClick={() => setSelectedRecord(record)}
                className={cn(
                  "p-4 border cursor-pointer transition-colors group relative",
                  selectedRecord?.id === record.id 
                    ? "bg-zinc-900 border-zinc-500" 
                    : "bg-zinc-950 border-zinc-800 hover:border-zinc-600",
                  record.status === 'FLAGGED' && "border-orange-500/50"
                )}
              >
                <div className="flex justify-between items-start mb-2">
                  <span className="text-[10px] font-bold mono-data px-1.5 py-0.5 bg-zinc-800 text-zinc-300 uppercase tracking-widest">
                    {record.source_type}
                  </span>
                  <span className="text-xs text-zinc-500 mono-data">{record.period_start}</span>
                </div>
                <div>
                  <p className="font-bold text-zinc-200 uppercase tracking-wide text-sm">{record.category}</p>
                  <p className="text-xs text-zinc-500 mt-1 truncate mono-data">
                    ID: {record.site_name || record.destination_iata || record.meter_id || 'UNKNOWN_SITE'}
                  </p>
                </div>
                {record.status === 'FLAGGED' && (
                  <div className="mt-4 flex items-center gap-2 text-orange-500 text-xs font-bold uppercase tracking-widest">
                    <AlertCircle className="w-3 h-3" />
                    {record.flags?.length} Issues Detected
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Right Details */}
      <div className="w-1/2 flex flex-col bg-zinc-950 border border-zinc-800 relative">
        {selectedRecord ? (
          <div className="flex flex-col h-full">
            <div className="p-6 border-b border-zinc-800 bg-zinc-950">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xl font-bold font-display text-zinc-100 uppercase tracking-widest">Record Details</h2>
                <span className={cn(
                  "px-2 py-1 text-[10px] font-bold uppercase tracking-widest border",
                  selectedRecord.status === 'FLAGGED' ? "bg-orange-500/10 text-orange-500 border-orange-500/30" :
                  selectedRecord.status === 'APPROVED' ? "bg-zinc-100 text-zinc-900 border-zinc-100" :
                  selectedRecord.status === 'LOCKED' ? "bg-zinc-800 text-zinc-400 border-zinc-700" :
                  "bg-zinc-900 text-zinc-400 border-zinc-800"
                )}>
                  {selectedRecord.status}
                </span>
              </div>
              <p className="text-zinc-500 text-xs mono-data uppercase">UID: {selectedRecord.id}</p>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
              {selectedRecord.flags?.length > 0 && (
                <div className="border border-orange-500/50 p-4 bg-orange-500/5">
                  <h3 className="text-orange-500 text-xs font-bold uppercase tracking-widest mb-3 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    System Flags
                  </h3>
                  <ul className="space-y-2">
                    {selectedRecord.flags.map(f => (
                      <li key={f.id} className="text-orange-400/90 text-xs mono-data flex items-start gap-2 bg-orange-500/10 p-2 border border-orange-500/20">
                        <span className="shrink-0 mt-0.5">&gt;</span>
                        {f.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h3 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest border-b border-zinc-800 pb-2">Normalized Output</h3>
                  <div className="space-y-4">
                    <div>
                      <p className="text-[10px] text-zinc-500 uppercase tracking-widest mb-1">Category</p>
                      <p className="font-bold text-zinc-200 text-sm">{selectedRecord.category}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-zinc-500 uppercase tracking-widest mb-1">Quantity</p>
                      <p className="font-bold text-zinc-100 mono-data">{selectedRecord.quantity_norm} <span className="text-zinc-500">{selectedRecord.unit_norm}</span></p>
                    </div>
                    <div>
                      <p className="text-[10px] text-zinc-500 uppercase tracking-widest mb-1">Calculated Emissions</p>
                      <p className="font-bold text-zinc-100 text-xl mono-data">{selectedRecord.co2e_kg} <span className="text-zinc-500 text-sm">kg CO2e</span></p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 flex flex-col">
                  <h3 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest border-b border-zinc-800 pb-2">Raw Telemetry</h3>
                  <div className="bg-zinc-900 border border-zinc-800 p-3 flex-1 overflow-y-auto custom-scrollbar max-h-48">
                    <pre className="text-[10px] text-zinc-400 font-mono whitespace-pre-wrap break-all">
                      {JSON.stringify(selectedRecord.raw_payload, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
              
              {selectedRecord.audit_trail?.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest border-b border-zinc-800 pb-2">Audit Log</h3>
                  <div className="space-y-2">
                    {selectedRecord.audit_trail.map(log => (
                      <div key={log.id} className="flex items-start gap-3 bg-zinc-900 p-3 border border-zinc-800">
                        <div className="mt-0.5 text-zinc-500">
                          {log.action === 'APPROVED' ? <CheckCircle2 className="w-4 h-4 text-zinc-300" /> : 
                           log.action === 'LOCKED' ? <Lock className="w-3 h-3 text-zinc-500" /> :
                           <Eye className="w-4 h-4" />}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-zinc-300 text-xs uppercase tracking-widest">{log.action}</span>
                            <span className="text-[10px] text-zinc-500 mono-data">{new Date(log.timestamp).toISOString()}</span>
                          </div>
                          <p className="text-xs text-zinc-400">{log.note}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {selectedRecord.status !== 'LOCKED' && (
              <div className="p-4 border-t border-zinc-800 bg-zinc-950 flex gap-3">
                <button 
                  onClick={() => handleAction(selectedRecord.id, 'approve')}
                  className="flex-1 bg-zinc-100 hover:bg-white text-zinc-950 font-bold uppercase tracking-widest text-sm py-3 transition-colors flex justify-center items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  CONFIRM_RECORD
                </button>
                <button 
                  onClick={() => handleAction(selectedRecord.id, 'reject')}
                  className="px-6 bg-zinc-950 hover:bg-red-500/10 text-red-500 border border-red-500/50 hover:border-red-500 font-bold uppercase tracking-widest text-sm py-3 transition-colors flex justify-center items-center gap-2"
                >
                  <Ban className="w-4 h-4" />
                  REJECT
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-zinc-600">
            <Search className="w-8 h-8 mb-4 text-zinc-700" />
            <p className="text-sm font-bold uppercase tracking-widest">AWAITING_SELECTION</p>
          </div>
        )}
      </div>
    </div>
  )
}
