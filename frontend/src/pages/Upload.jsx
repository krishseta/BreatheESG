import { useState, useRef } from 'react'
import { UploadCloud, CheckCircle2, AlertTriangle, Loader2, FileText, GripVertical } from 'lucide-react'
import { useQuery, useMutation } from '@tanstack/react-query'
import api from '../lib/api'
import { cn } from '../lib/utils'

export default function Upload() {
  const [file, setFile] = useState(null)
  const [sourceType, setSourceType] = useState('SAP')
  const fileInputRef = useRef(null)

  const { data: sampleData = [] } = useQuery({
    queryKey: ['sampleData'],
    queryFn: async () => {
      const res = await api.get('/ingestion/sample-data/')
      return res.data
    }
  })

  const uploadMutation = useMutation({
    mutationFn: async (formData) => {
      const res = await api.post('/ingestion/upload/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      return res.data
    }
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!file) return
    const formData = new FormData()
    formData.append('file', file)
    formData.append('source_type', sourceType)
    uploadMutation.mutate(formData)
  }

  return (
    <div className="h-full flex flex-col p-8">
      <header className="border-b border-zinc-800 pb-4 shrink-0">
        <h1 className="text-2xl font-bold font-display text-zinc-100 uppercase tracking-wide mb-1">Data Ingestion</h1>
        <p className="text-sm text-zinc-500 mono-data">SELECT_SOURCE &gt; UPLOAD_FILE &gt; NORMALIZE</p>
      </header>

      <div className="flex-1 overflow-y-auto custom-scrollbar py-8 pr-4 space-y-8 min-h-0">
        <div className="bg-zinc-950 border border-zinc-800 p-8">
          <form onSubmit={handleSubmit} className="space-y-8 max-w-4xl">
          <div>
            <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-3">Data Source Type</label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {['SAP', 'UTILITY', 'TRAVEL'].map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSourceType(type)}
                  className={cn(
                    "px-4 py-3 border text-xs font-bold uppercase tracking-widest transition-colors",
                    sourceType === type 
                      ? "bg-zinc-100 border-zinc-100 text-zinc-900" 
                      : "bg-zinc-950 border-zinc-800 text-zinc-500 hover:border-zinc-600 hover:text-zinc-300"
                  )}
                >
                  {type === 'SAP' ? 'SAP Fuel Export' : type === 'UTILITY' ? 'Utility CSV' : 'Travel Report'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-3">Upload File</label>
            <div 
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const sampleFilename = e.dataTransfer.getData('sampleFilename')
                if (sampleFilename) {
                  const sample = sampleData.find(s => s.filename === sampleFilename)
                  if (sample) {
                    const synthesizedFile = new File([sample.content], sample.filename, { type: sample.filename.endsWith('csv') ? 'text/csv' : 'text/plain' })
                    setFile(synthesizedFile)
                    setSourceType(sample.source_type)
                  }
                } else if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                  setFile(e.dataTransfer.files[0])
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className="border border-dashed border-zinc-700 p-12 text-center hover:border-zinc-500 transition-colors bg-zinc-900/20 cursor-pointer group"
            >
              <input 
                ref={fileInputRef}
                type="file" 
                onChange={(e) => setFile(e.target.files[0])}
                className="hidden"
              />
              <div className="flex flex-col items-center justify-center space-y-4">
                <div className="p-3 border border-zinc-800 bg-zinc-950 text-zinc-500 group-hover:text-zinc-300 transition-colors">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-zinc-300 font-bold text-sm tracking-wide">{file ? file.name : "CLICK_OR_DRAG_FILE"}</p>
                  <p className="text-zinc-600 mono-data text-xs mt-2">SUPPORTS: .TXT (SAP) / .CSV</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t border-zinc-800">
            <button 
              type="submit" 
              disabled={!file || uploadMutation.isPending}
              className="px-8 py-3 bg-zinc-100 hover:bg-white text-zinc-950 font-bold uppercase tracking-widest text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {uploadMutation.isPending ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> PROCESSING_DATA...</>
              ) : (
                'INITIATE_INGESTION'
              )}
            </button>
          </div>
        </form>
      </div>

      {uploadMutation.isSuccess && (
        <div className="bg-zinc-950 border border-zinc-800 p-6">
          <div className="flex items-center gap-3 mb-6 border-b border-zinc-800 pb-4">
            <CheckCircle2 className="w-5 h-5 text-zinc-100" />
            <h3 className="text-sm font-bold text-zinc-100 uppercase tracking-widest">Ingestion Job Completed</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="border border-zinc-800 p-4">
              <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">Total Rows</p>
              <p className="text-2xl font-bold text-zinc-100 mono-data">{uploadMutation.data.total_rows}</p>
            </div>
            <div className="border border-zinc-800 p-4">
              <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">Parsed</p>
              <p className="text-2xl font-bold text-zinc-100 mono-data">{uploadMutation.data.parsed_rows}</p>
            </div>
            <div className="border border-orange-500/50 p-4 bg-orange-500/5">
              <p className="text-xs font-bold text-orange-500 uppercase tracking-widest mb-2">Flagged</p>
              <p className="text-2xl font-bold text-orange-500 mono-data">{uploadMutation.data.flagged_rows}</p>
            </div>
            <div className="border border-red-500/50 p-4 bg-red-500/5">
              <p className="text-xs font-bold text-red-500 uppercase tracking-widest mb-2">Failed</p>
              <p className="text-2xl font-bold text-red-500 mono-data">{uploadMutation.data.failed_rows}</p>
            </div>
          </div>
        </div>
      )}

      {/* Sample Data Visualizer */}
      {sampleData.length > 0 && (
        <div className="bg-zinc-950 border border-zinc-800 p-8">
          <header className="mb-6 pb-4 border-b border-zinc-800 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold font-display text-zinc-100 uppercase tracking-wide">Sample Data Explorer</h2>
              <p className="text-xs text-zinc-500 mono-data mt-1">DRAG_AND_DROP_TO_UPLOAD</p>
            </div>
          </header>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {sampleData.map(sample => (
              <div 
                key={sample.filename}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('sampleFilename', sample.filename)
                }}
                className="border border-zinc-800 bg-zinc-900 cursor-grab active:cursor-grabbing hover:border-zinc-500 transition-colors group flex flex-col shadow-xl shadow-black/20"
              >
                <div className="p-3 border-b border-zinc-800 flex items-center gap-3 bg-zinc-950">
                  <GripVertical className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 transition-colors" />
                  <FileText className="w-4 h-4 text-orange-500" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-zinc-300 tracking-wide truncate">{sample.filename}</p>
                    <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-0.5">{sample.source_type}</p>
                  </div>
                </div>
                <div className="p-4 text-[10px] mono-data text-zinc-400 overflow-hidden h-32 relative bg-zinc-900/50">
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-zinc-900 to-transparent z-10" />
                  <pre className="whitespace-pre-wrap opacity-70">
                    {sample.content.split('\n').slice(0, 10).join('\n')}
                  </pre>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      </div>
    </div>
  )
}
