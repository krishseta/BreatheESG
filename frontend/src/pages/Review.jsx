import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, CheckCircle2, Ban, Eye, Search, Database, Lock, SplitSquareHorizontal, Info } from 'lucide-react'
import api from '../lib/api'
import { cn } from '../lib/utils'

const getHelpText = (issueType) => {
  switch (issueType) {
    case 'DENSITY_ASSUMPTION': return 'A default density was used to convert volume to mass. Verify if the standard density applies to your specific material.'
    case 'DATE_PARSE_ERROR': return 'The provided date format could not be parsed. Check the raw telemetry for invalid or missing dates.'
    case 'INVALID_NUMERIC': return 'A numeric value contains invalid characters or is formatted incorrectly. Review the source field.'
    case 'UNRESOLVED_CODE': return 'The identifier (e.g. Plant Code) could not be mapped to a known facility. Check your lookup tables.'
    case 'MISSING_FIELD': return 'A required field is missing from the payload. Ensure the source system is exporting all necessary columns.'
    case 'DISTANCE_ESTIMATED': return 'Distance was estimated using airport coordinates or defaults. Provide exact distance if higher accuracy is needed.'
    case 'READING_MISMATCH': return 'The closing minus opening reading does not match the reported consumption. Verify the meter readings.'
    case 'OUTLIER': return 'The quantity is unusually high or low compared to historical data. Confirm the value is correct.'
    case 'NEGATIVE_QUANTITY': return 'The quantity is negative. If this is not a reversal or correction, it may be an error.'
    case 'UNKNOWN_UNIT': return 'The unit of measurement is not recognized. Ensure standard units (e.g. kWh, L, kg) are used.'
    default: return 'Review the issue details and verify against the raw telemetry.'
  }
}

function RecordDetailColumn({ record }) {
  if (!record) return null
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-[10px] text-zinc-500 uppercase tracking-widest mb-1">Category</p>
          <p className="font-bold text-zinc-200 text-sm">{record.category}</p>
        </div>
        <div>
          <p className="text-[10px] text-zinc-500 uppercase tracking-widest mb-1">Date</p>
          <p className="font-bold text-zinc-200 text-sm mono-data">{record.period_start}</p>
        </div>
        <div>
          <p className="text-[10px] text-zinc-500 uppercase tracking-widest mb-1">Quantity</p>
          <p className="font-bold text-zinc-100 mono-data">{record.quantity_norm} <span className="text-zinc-500">{record.unit_norm}</span></p>
        </div>
        <div>
          <p className="text-[10px] text-zinc-500 uppercase tracking-widest mb-1">Calculated Emissions</p>
          <p className="font-bold text-zinc-100 mono-data">{record.co2e_kg} <span className="text-zinc-500 text-xs">kg CO2e</span></p>
        </div>
      </div>
      <div>
        <h3 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest border-b border-zinc-800 pb-2 mb-3">Raw Telemetry</h3>
        <div className="grid grid-cols-1 gap-y-3">
          {Object.entries(record.raw_payload || {}).map(([key, value]) => (
            <div key={key} className="flex flex-col">
              <span className="text-[10px] text-zinc-500 uppercase tracking-widest">{key}</span>
              <span className="text-xs text-zinc-300 mono-data break-all">
                {value !== null && value !== undefined && value !== '' ? String(value) : <span className="text-zinc-600">NULL</span>}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function Review() {
  const queryClient = useQueryClient()
  const [selectedRecord, setSelectedRecord] = useState(null)
  const [filter, setFilter] = useState('FLAGGED')
  const [comparisonRecordId, setComparisonRecordId] = useState(null)
  
  const { data: records, isLoading } = useQuery({
    queryKey: ['records', filter],
    queryFn: async () => {
      const res = await api.get(`/records/?status=${filter}`)
      return res.data.results || res.data
    }
  })

  const { data: comparisonRecord } = useQuery({
    queryKey: ['record', comparisonRecordId],
    queryFn: async () => {
      const res = await api.get(`/records/${comparisonRecordId}/`)
      return res.data
    },
    enabled: !!comparisonRecordId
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
      setComparisonRecordId(null)
    }
  })

  const handleAction = (id, action, customComment) => {
    let comment = customComment
    if (!comment) {
      comment = action === 'reject' ? prompt("Rejection reason:") : "Reviewed"
    }
    if (action === 'reject' && !comment) return
    reviewMutation.mutate({ id, action, comment })
  }

  return (
    <div className="flex flex-1 h-full min-h-0 gap-6 p-8">
      {/* Left List (W-1/3 to make it smaller as requested) */}
      <div className="w-1/3 flex flex-col bg-zinc-950 border border-zinc-800 min-w-[320px]">
        <div className="p-4 border-b border-zinc-800 bg-zinc-950 shrink-0">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold font-display text-zinc-100 uppercase tracking-widest flex items-center gap-2">
              <Database className="w-4 h-4 text-zinc-500" />
              Data Review Queue
            </h2>
          </div>
          <div className="flex gap-2 flex-wrap">
            {['PENDING', 'FLAGGED', 'APPROVED', 'LOCKED', 'REJECTED'].map(f => (
              <button
                key={f}
                onClick={() => {
                  setFilter(f)
                  setSelectedRecord(null)
                  setComparisonRecordId(null)
                }}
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
                onClick={() => {
                  setSelectedRecord(record)
                  setComparisonRecordId(null)
                }}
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
                  <span className="text-[10px] text-zinc-500 mono-data">{record.period_start}</span>
                </div>
                <div>
                  <p className="font-bold text-zinc-200 uppercase tracking-wide text-sm truncate">{record.category}</p>
                  <p className="text-xs text-zinc-500 mt-1 truncate mono-data">
                    ID: {record.site_name || record.destination_iata || record.meter_id || 'UNKNOWN_SITE'}
                  </p>
                </div>
                {record.status === 'FLAGGED' && (
                  <div className="mt-4 flex items-center gap-2 text-orange-500 text-[10px] font-bold uppercase tracking-widest">
                    <AlertCircle className="w-3 h-3" />
                    {record.flags?.length} Issues Detected
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Right Details (W-2/3 to expand details as requested) */}
      <div className="w-2/3 flex flex-col bg-zinc-950 border border-zinc-800 relative">
        {selectedRecord ? (
          comparisonRecordId ? (
            /* COMPARISON VIEW */
            <div className="flex flex-col h-full">
              <div className="p-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-950 shrink-0">
                <h2 className="text-lg font-bold font-display text-zinc-100 uppercase tracking-widest flex items-center gap-2">
                  <SplitSquareHorizontal className="w-5 h-5 text-orange-500" />
                  Duplicate Comparison
                </h2>
                <button 
                  onClick={() => setComparisonRecordId(null)} 
                  className="text-zinc-500 hover:text-zinc-300 text-[10px] font-bold uppercase tracking-widest border border-zinc-800 px-3 py-1.5 bg-zinc-900"
                >
                  Close Comparison
                </button>
              </div>
              
              <div className="flex-1 flex overflow-hidden">
                {/* Incoming Record */}
                <div className="w-1/2 flex flex-col border-r border-zinc-800 bg-zinc-950/50">
                  <div className="p-4 border-b border-zinc-800 bg-orange-500/10">
                    <span className="text-[10px] font-bold text-orange-500 uppercase tracking-widest flex items-center gap-2">
                      <AlertCircle className="w-3 h-3" /> Incoming Record
                    </span>
                    <p className="text-zinc-300 text-xs mono-data mt-1 truncate">{selectedRecord.id}</p>
                  </div>
                  <div className="p-6 flex-1 overflow-y-auto custom-scrollbar">
                    <RecordDetailColumn record={selectedRecord} />
                  </div>
                </div>

                {/* Existing Duplicate */}
                <div className="w-1/2 flex flex-col bg-zinc-950">
                  <div className="p-4 border-b border-zinc-800">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                      <Database className="w-3 h-3" /> Existing Record
                    </span>
                    <p className="text-zinc-300 text-xs mono-data mt-1 truncate">{comparisonRecordId}</p>
                  </div>
                  <div className="p-6 flex-1 overflow-y-auto custom-scrollbar">
                    {comparisonRecord ? (
                      <RecordDetailColumn record={comparisonRecord} />
                    ) : (
                      <div className="flex items-center justify-center h-full text-zinc-500 mono-data animate-pulse text-xs">
                        FETCHING_RECORD...
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-zinc-800 bg-zinc-950 flex gap-3 shrink-0">
                <button 
                  onClick={() => handleAction(selectedRecord.id, 'reject', `Rejected as duplicate of ${comparisonRecordId}`)}
                  className="flex-1 bg-zinc-950 hover:bg-red-500/10 text-red-500 border border-red-500/50 hover:border-red-500 font-bold uppercase tracking-widest text-[10px] py-3 transition-colors flex justify-center items-center gap-2"
                >
                  <Ban className="w-4 h-4" />
                  REJECT INCOMING AS DUPLICATE
                </button>
                <button 
                  onClick={() => handleAction(selectedRecord.id, 'approve', `Approved despite duplicate warning for ${comparisonRecordId}`)}
                  className="flex-1 bg-zinc-100 hover:bg-white text-zinc-950 font-bold uppercase tracking-widest text-[10px] py-3 transition-colors flex justify-center items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  ACCEPT & KEEP BOTH
                </button>
              </div>
            </div>
          ) : (
            /* STANDARD RECORD DETAILS */
            <div className="flex flex-col h-full">
              <div className="p-6 border-b border-zinc-800 bg-zinc-950 flex items-start justify-between shrink-0">
                <div>
                  <h2 className="text-xl font-bold font-display text-zinc-100 uppercase tracking-widest mb-2">Record Details</h2>
                  <p className="text-zinc-500 text-xs mono-data uppercase">UID: {selectedRecord.id}</p>
                </div>
                <span className={cn(
                  "px-2 py-1 text-[10px] font-bold uppercase tracking-widest border",
                  selectedRecord.status === 'FLAGGED' ? "bg-orange-500/10 text-orange-500 border-orange-500/30" :
                  selectedRecord.status === 'REJECTED' ? "bg-red-500/10 text-red-500 border-red-500/30" :
                  selectedRecord.status === 'APPROVED' ? "bg-zinc-100 text-zinc-900 border-zinc-100" :
                  selectedRecord.status === 'LOCKED' ? "bg-zinc-800 text-zinc-400 border-zinc-700" :
                  "bg-zinc-900 text-zinc-400 border-zinc-800"
                )}>
                  {selectedRecord.status}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
                {selectedRecord.status === 'REJECTED' && selectedRecord.review_comment && (
                  <div className="border border-red-500/50 p-4 bg-red-500/5">
                    <h3 className="text-red-500 text-xs font-bold uppercase tracking-widest mb-3 flex items-center gap-2">
                      <Ban className="w-4 h-4" />
                      Rejection Reason
                    </h3>
                    <p className="text-red-400/90 text-sm mono-data">{selectedRecord.review_comment}</p>
                  </div>
                )}

                {selectedRecord.flags?.length > 0 && (
                  <div className="border border-orange-500/50 p-4 bg-orange-500/5">
                    <h3 className="text-orange-500 text-xs font-bold uppercase tracking-widest mb-3 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4" />
                      System Flags
                    </h3>
                    <ul className="space-y-3">
                      {selectedRecord.flags.map(f => {
                        const dupMatch = f.message.match(/Possible duplicate of record\s+([a-f0-9\-]+)/i)
                        const dupId = dupMatch ? dupMatch[1] : null
                        return (
                          <li key={f.id} className="text-orange-400/90 text-xs mono-data flex items-start justify-between gap-4 bg-orange-500/10 p-3 border border-orange-500/20">
                            <span className="flex-1 mt-1">
                              <span className="shrink-0 mr-2 text-orange-500 font-bold">&gt;</span>
                              {f.message}
                            </span>
                            {dupId ? (
                              <button
                                onClick={() => setComparisonRecordId(dupId)}
                                className="shrink-0 bg-orange-500 hover:bg-orange-400 text-zinc-950 px-3 py-1.5 font-bold uppercase tracking-widest text-[10px] transition-colors flex items-center gap-2"
                              >
                                <SplitSquareHorizontal className="w-3 h-3" />
                                Compare
                              </button>
                            ) : (
                              <div className="relative group/tooltip flex items-center shrink-0">
                                <Info className="w-4 h-4 text-orange-500/70 hover:text-orange-500 transition-colors cursor-help" />
                                <div className="absolute right-0 top-full mt-2 w-64 p-3 bg-zinc-900 border border-zinc-700 text-zinc-300 text-xs hidden group-hover/tooltip:block z-50 shadow-xl shadow-black/50 font-sans normal-case">
                                  <p className="font-bold text-orange-500 mb-1 uppercase tracking-widest">{f.issue_type}</p>
                                  {getHelpText(f.issue_type)}
                                </div>
                              </div>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <h3 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest border-b border-zinc-800 pb-2">Normalized Output</h3>
                    <div className="space-y-5">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[10px] text-zinc-500 uppercase tracking-widest mb-1">Category</p>
                          <p className="font-bold text-zinc-200 text-sm">{selectedRecord.category}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-zinc-500 uppercase tracking-widest mb-1">Date</p>
                          <p className="font-bold text-zinc-200 text-sm mono-data">{selectedRecord.period_start}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[10px] text-zinc-500 uppercase tracking-widest mb-1">Quantity</p>
                          <p className="font-bold text-zinc-100 mono-data">{selectedRecord.quantity_norm} <span className="text-zinc-500">{selectedRecord.unit_norm}</span></p>
                        </div>
                        <div>
                          <p className="text-[10px] text-zinc-500 uppercase tracking-widest mb-1">Source Type</p>
                          <p className="font-bold text-zinc-200 text-sm">{selectedRecord.source_type}</p>
                        </div>
                      </div>
                      <div>
                        <p className="text-[10px] text-zinc-500 uppercase tracking-widest mb-1">Calculated Emissions</p>
                        <p className="font-bold text-zinc-100 text-xl mono-data">{selectedRecord.co2e_kg} <span className="text-zinc-500 text-sm">kg CO2e</span></p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest border-b border-zinc-800 pb-2">Raw Telemetry</h3>
                    <div className="bg-zinc-900/50 border border-zinc-800 p-4">
                      <div className="grid grid-cols-1 gap-y-4">
                        {Object.entries(selectedRecord.raw_payload || {}).map(([key, value]) => (
                          <div key={key} className="flex flex-col">
                            <span className="text-[10px] text-zinc-500 uppercase tracking-widest mb-1">{key}</span>
                            <span className="text-xs text-zinc-300 mono-data break-all">
                              {value !== null && value !== undefined && value !== '' ? String(value) : <span className="text-zinc-600">NULL</span>}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                
                {selectedRecord.audit_trail?.length > 0 && (
                  <div className="space-y-4">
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

              {selectedRecord.status !== 'LOCKED' && selectedRecord.status !== 'REJECTED' && (
                <div className="p-4 border-t border-zinc-800 bg-zinc-950 flex gap-3 shrink-0">
                  {selectedRecord.status === 'APPROVED' ? (
                    <button 
                      onClick={() => handleAction(selectedRecord.id, 'lock', 'Manually locked after approval')}
                      className="flex-1 bg-zinc-100 hover:bg-white text-zinc-950 font-bold uppercase tracking-widest text-[10px] py-3 transition-colors flex justify-center items-center gap-2"
                    >
                      <Lock className="w-4 h-4" />
                      LOCK_RECORD
                    </button>
                  ) : (
                    <button 
                      onClick={() => handleAction(selectedRecord.id, 'approve')}
                      className="flex-1 bg-zinc-100 hover:bg-white text-zinc-950 font-bold uppercase tracking-widest text-[10px] py-3 transition-colors flex justify-center items-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      CONFIRM_RECORD
                    </button>
                  )}
                  <button 
                    onClick={() => handleAction(selectedRecord.id, 'reject')}
                    className="px-6 bg-zinc-950 hover:bg-red-500/10 text-red-500 border border-red-500/50 hover:border-red-500 font-bold uppercase tracking-widest text-[10px] py-3 transition-colors flex justify-center items-center gap-2"
                  >
                    <Ban className="w-4 h-4" />
                    REJECT
                  </button>
                </div>
              )}
            </div>
          )
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-zinc-600 bg-zinc-950">
            <Search className="w-8 h-8 mb-4 text-zinc-700" />
            <p className="text-sm font-bold uppercase tracking-widest">AWAITING_SELECTION</p>
          </div>
        )}
      </div>
    </div>
  )
}
