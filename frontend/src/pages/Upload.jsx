import { useState } from 'react'
import { UploadCloud, CheckCircle2, AlertTriangle, Loader2, FileText, Download, Play, GripVertical, Database } from 'lucide-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import api from '../lib/api'
import { cn } from '../lib/utils'

export default function Upload() {
  const [file, setFile] = useState(null)
  const [sourceType, setSourceType] = useState('SAP')
  const [isDragOver, setIsDragOver] = useState(false)

  // Fetch sample data
  const { data: sampleFiles, isLoading: isLoadingSamples } = useQuery({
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

  // --- Drag and Drop Handlers for Sample Cards ---
  const handleDragStart = (e, sample) => {
    e.dataTransfer.setData('application/json', JSON.stringify(sample))
    e.dataTransfer.effectAllowed = 'copy'
  }

  // --- Drag and Drop Handlers for Dropzone ---
  const handleDragOver = (e) => {
    e.preventDefault()
    setIsDragOver(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    setIsDragOver(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragOver(false)

    // Check if it's a dragged sample file
    const sampleDataString = e.dataTransfer.getData('application/json')
    if (sampleDataString) {
      try {
        const sample = JSON.parse(sampleDataString)
        const newFile = new File([sample.content], sample.filename, { type: "text/plain" })
        setFile(newFile)
        setSourceType(sample.source_type)
        return
      } catch (err) {
        console.error("Error parsing sample data drop:", err)
      }
    }

    // Check if it's a standard OS file drop
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setFile(e.dataTransfer.files[0])
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8 h-full flex flex-col">
      <header className="border-b border-zinc-800 pb-4 shrink-0">
        <h1 className="text-2xl font-bold font-display text-zinc-100 uppercase tracking-wide mb-1">Data Ingestion</h1>
        <p className="text-sm text-zinc-500 mono-data">SELECT_SOURCE &gt; UPLOAD_FILE &gt; NORMALIZE</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 flex-1 min-h-0">
        
        {/* LEFT PANE: Upload Form */}
        <div className="lg:col-span-2 space-y-6 flex flex-col min-h-0">
          <div className="bg-zinc-950 border border-zinc-800 p-8 shrink-0">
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
                <div 
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={cn(
                    "border border-dashed p-12 text-center transition-all bg-zinc-900/20 relative group cursor-pointer",
                    isDragOver 
                      ? "border-orange-500 bg-orange-500/5 scale-[1.02]" 
                      : "border-zinc-700 hover:border-zinc-500"
                  )}
                >
                  <input 
                    type="file" 
                    onChange={(e) => setFile(e.target.files[0])}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                  />
                  <div className="flex flex-col items-center justify-center space-y-4 pointer-events-none relative z-10">
                    <div className={cn(
                      "p-3 border transition-colors",
                      isDragOver ? "border-orange-500/50 bg-orange-500/10 text-orange-500" : "border-zinc-800 bg-zinc-950 text-zinc-500 group-hover:text-zinc-300"
                    )}>
                      <UploadCloud className="w-6 h-6" />
                    </div>
                    <div>
                      <p className={cn("font-bold text-sm tracking-wide transition-colors", isDragOver ? "text-orange-500" : "text-zinc-300")}>
                        {file ? file.name : "CLICK_OR_DRAG_FILE"}
                      </p>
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

          {/* Results Pane */}
          {uploadMutation.isSuccess && (
            <div className="bg-zinc-950 border border-zinc-800 p-6 shrink-0">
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

        {/* RIGHT PANE: Sample Data Visualizer */}
        <div className="lg:col-span-1 border border-zinc-800 bg-zinc-950/50 flex flex-col overflow-hidden max-h-[calc(100vh-12rem)]">
          <div className="p-4 border-b border-zinc-800 bg-zinc-900/50 flex justify-between items-center shrink-0">
            <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest flex items-center gap-2">
              <Database className="w-4 h-4" />
              Sample Data Lab
            </h3>
          </div>
          
          <div className="p-4 flex-1 overflow-y-auto custom-scrollbar space-y-4">
            <p className="text-xs text-zinc-500 leading-relaxed mb-4">
              Drag and drop these sample datasets into the upload area to test the ingestion pipelines.
            </p>

            {isLoadingSamples ? (
              <div className="flex justify-center items-center h-32">
                <Loader2 className="w-5 h-5 text-zinc-500 animate-spin" />
              </div>
            ) : sampleFiles && sampleFiles.length > 0 ? (
              sampleFiles.map((sample, idx) => (
                <div 
                  key={idx}
                  draggable
                  onDragStart={(e) => handleDragStart(e, sample)}
                  className="group bg-zinc-900 border border-zinc-800 hover:border-orange-500/50 transition-all cursor-grab active:cursor-grabbing p-4 flex flex-col gap-3 relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <GripVertical className="w-4 h-4 text-orange-500/50" />
                  </div>
                  
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-zinc-950 border border-zinc-800 text-zinc-400 group-hover:text-orange-500 group-hover:border-orange-500/30 transition-colors shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 pr-4">
                      <h4 className="text-sm font-bold text-zinc-200 truncate">{sample.filename}</h4>
                      <p className="text-[10px] text-zinc-500 mono-data uppercase tracking-wider mt-1">
                        Type: {sample.source_type}
                      </p>
                    </div>
                  </div>
                  
                  <div className="mt-2 bg-zinc-950 border border-zinc-800/50 p-3 rounded-sm h-24 overflow-hidden relative">
                    <pre className="text-[9px] text-zinc-600 mono-data whitespace-pre-wrap leading-tight break-all">
                      {sample.content}
                    </pre>
                    <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-zinc-950 to-transparent"></div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center p-8 text-zinc-600 text-xs border border-dashed border-zinc-800">
                No sample files found.
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  )
}
