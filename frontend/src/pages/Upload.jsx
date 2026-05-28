import { useState } from 'react'
import { UploadCloud, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import api from '../lib/api'
import { cn } from '../lib/utils'

export default function Upload() {
  const [file, setFile] = useState(null)
  const [sourceType, setSourceType] = useState('SAP')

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
    <div className="max-w-4xl mx-auto space-y-8">
      <header className="border-b border-zinc-800 pb-4">
        <h1 className="text-2xl font-bold font-display text-zinc-100 uppercase tracking-wide mb-1">Data Ingestion</h1>
        <p className="text-sm text-zinc-500 mono-data">SELECT_SOURCE &gt; UPLOAD_FILE &gt; NORMALIZE</p>
      </header>

      <div className="bg-zinc-950 border border-zinc-800 p-8">
        <form onSubmit={handleSubmit} className="space-y-8">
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
            <div className="border border-dashed border-zinc-700 p-12 text-center hover:border-zinc-500 transition-colors bg-zinc-900/20 relative group cursor-pointer">
              <input 
                type="file" 
                onChange={(e) => setFile(e.target.files[0])}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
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
    </div>
  )
}
