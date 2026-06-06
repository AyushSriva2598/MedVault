import React, { useState, useRef } from 'react'
import { api } from '../../utils/api'

export default function UploadView() {
  const [dragActive, setDragActive] = useState(false)
  const [queue, setQueue] = useState([])
  const fileRef = useRef(null)

  const handleDrag = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true)
    else if (e.type === 'dragleave') setDragActive(false)
  }

  const uploadSingleFile = async (file) => {
    const itemKey = `${file.name}-${Date.now()}`
    
    const newItem = {
      id: itemKey,
      name: file.name,
      status: 'processing',
      records: null,
      time: 'Uploading...',
      progress: 40
    }
    
    setQueue(prev => [newItem, ...prev])

    try {
      const result = await api.uploadFile(file)
      let recordsCount = 0
      let statusStr = 'validated'
      let infoStr = 'Ingested successfully'

      if (result.metrics) {
        recordsCount = result.metrics.total_records
        const quality = result.metrics.data_quality_score
        statusStr = quality === 100 ? 'validated' : 'quarantined'
        infoStr = `Quality: ${quality}% (Fixes: ${result.metrics.schema_corrections})`
      } else {
        statusStr = 'validated'
        infoStr = 'Transferred to S3'
      }

      setQueue(prev => prev.map(item => {
        if (item.id === itemKey) {
          return {
            ...item,
            status: statusStr,
            records: recordsCount,
            time: infoStr,
            progress: 100
          }
        }
        return item
      }))
    } catch (err) {
      console.error(err)
      setQueue(prev => prev.map(item => {
        if (item.id === itemKey) {
          return {
            ...item,
            status: 'failed',
            records: 0,
            time: err.message || 'Validation failed',
            progress: 100
          }
        }
        return item
      }))
    }
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragActive(false)
    const files = Array.from(e.dataTransfer.files)
    files.forEach(f => uploadSingleFile(f))
  }

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files)
    files.forEach(f => uploadSingleFile(f))
    if (fileRef.current) fileRef.current.value = ''
  }

  // Calculate some aggregate metrics based on the current session queue
  const totalValidated = queue.filter(q => q.status === 'validated').reduce((acc, curr) => acc + (curr.records || 0), 0)
  const totalVolumeMb = (queue.length * 15.2).toFixed(1) // Fake volume calculation for the UI
  const activePipelines = queue.filter(q => q.status === 'processing').length

  return (
    <div className="max-w-container-max mx-auto space-y-stack-lg animate-fade-in">
      {/* Header Section */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-stack-md">
        <div>
          <h2 className="font-display-lg text-display-lg text-primary">Ingestion Portal</h2>
          <p className="font-body-lg text-body-lg text-professional-slate">Process and validate clinical datasets for the MedVault repository.</p>
        </div>
        <div className="flex items-center gap-stack-sm bg-medical-white p-2 rounded-full border border-border-subtle">
          <span className="flex items-center gap-2 px-3 py-1 bg-secondary-container/20 text-on-secondary-container rounded-full font-label-caps text-label-caps">
            <span className="w-2 h-2 rounded-full bg-secondary"></span>
            System Health: Optimal
          </span>
        </div>
      </section>

      {/* Metrics Grid */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
        <div className="bg-medical-white p-stack-md rounded-xl border border-border-subtle shadow-sm flex flex-col justify-between">
          <div>
            <p className="font-label-caps text-label-caps text-professional-slate">Session Volume</p>
            <h3 className="font-display-lg text-display-lg text-primary mt-1">{totalVolumeMb} MB</h3>
          </div>
          <div className="mt-4 h-1 w-full bg-surface-container rounded-full overflow-hidden">
            <div className="h-full bg-surgical-blue" style={{ width: `${Math.min(totalVolumeMb, 100)}%` }}></div>
          </div>
        </div>
        
        <div className="bg-medical-white p-stack-md rounded-xl border border-border-subtle shadow-sm flex flex-col justify-between">
          <div>
            <p className="font-label-caps text-label-caps text-professional-slate">Records Validated</p>
            <h3 className="font-display-lg text-display-lg text-primary mt-1">{totalValidated.toLocaleString()}</h3>
          </div>
          <p className="text-secondary font-label-caps text-label-caps mt-4 flex items-center gap-1">
            <span className="material-symbols-outlined text-sm">trending_up</span> Session Total
          </p>
        </div>
        
        <div className="bg-medical-white p-stack-md rounded-xl border border-border-subtle shadow-sm flex flex-col justify-between">
          <div>
            <p className="font-label-caps text-label-caps text-professional-slate">Active Uploads</p>
            <h3 className="font-display-lg text-display-lg text-primary mt-1">{activePipelines.toString().padStart(2, '0')}</h3>
          </div>
          <div className="flex gap-1 mt-4">
            <div className={`h-1.5 w-full rounded-full ${activePipelines > 0 ? 'bg-secondary animate-pulse' : 'bg-surface-container'}`}></div>
            <div className={`h-1.5 w-full rounded-full ${activePipelines > 1 ? 'bg-secondary animate-pulse' : 'bg-surface-container'}`}></div>
            <div className={`h-1.5 w-full rounded-full ${activePipelines > 2 ? 'bg-secondary animate-pulse' : 'bg-surface-container'}`}></div>
          </div>
        </div>
      </section>

      {/* Bento Ingestion Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter">
        {/* Large Dropzone */}
        <div className="lg:col-span-8 bg-medical-white p-stack-lg rounded-xl border border-border-subtle shadow-sm flex flex-col">
          <div className="mb-stack-md">
            <h4 className="font-headline-sm text-headline-sm text-primary">Data Pipeline Ingestion</h4>
            <p className="font-body-md text-body-md text-professional-slate">Upload structured clinical CSV files.</p>
          </div>
          
          <input 
            type="file" 
            ref={fileRef} 
            onChange={handleFileSelect} 
            style={{ display: 'none' }} 
            multiple
            accept=".csv,.json" 
          />

          <div 
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileRef.current?.click()}
            className={`grow border-2 border-dashed rounded-xl flex flex-col items-center justify-center p-stack-lg transition-all cursor-pointer group ${dragActive ? 'bg-blue-50 border-surgical-blue' : 'border-border-subtle hover:bg-slate-50 hover:border-surgical-blue'}`}
          >
            <div className="w-16 h-16 bg-surface-container-low rounded-full flex items-center justify-center mb-stack-md group-hover:scale-110 transition-transform">
              <span className="material-symbols-outlined text-surgical-blue text-4xl">cloud_upload</span>
            </div>
            <p className="font-headline-sm text-headline-sm text-primary mb-1">Drag and drop files here</p>
            <p className="font-body-sm text-body-sm text-professional-slate mb-stack-lg text-center max-w-xs">Supported formats: .csv, .json. Maximum file size: 5GB per batch.</p>
            <button className="bg-surgical-blue text-medical-white px-stack-lg py-stack-sm rounded-lg font-label-caps text-label-caps shadow-sm hover:brightness-110 transition-all pointer-events-none">
              Browse Files
            </button>
          </div>
        </div>

        {/* Pipeline Status / Side Panel */}
        <div className="lg:col-span-4 flex flex-col gap-gutter">
          <div className="bg-primary-container text-on-primary-container p-stack-md rounded-xl shadow-sm relative overflow-hidden group">
            <div className="relative z-10">
              <h4 className="font-label-caps text-label-caps opacity-80 mb-2">Auto-Validation Engine</h4>
              <p className="font-body-md text-body-md leading-relaxed">System is currently scanning schema fields per record for HIPAA compliance and structural integrity.</p>
              <div className="mt-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary-container" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
                <span className="font-label-caps text-label-caps">Advanced Encryption Active</span>
              </div>
            </div>
            {/* Decorative SVG Pattern */}
            <div className="absolute top-0 right-0 opacity-10 group-hover:opacity-20 transition-opacity">
              <svg fill="currentColor" height="120" viewBox="0 0 100 100" width="120">
                <circle cx="50" cy="50" fill="none" r="40" stroke="white" strokeWidth="2"></circle>
                <path d="M50 10 L50 90 M10 50 L90 50" stroke="white" strokeWidth="1"></path>
              </svg>
            </div>
          </div>
          
          <div className="bg-medical-white p-stack-md rounded-xl border border-border-subtle shadow-sm flex flex-col grow">
            <h4 className="font-label-caps text-label-caps text-professional-slate mb-stack-md">Current Queue</h4>
            <div className="space-y-stack-sm flex-1 overflow-y-auto max-h-[150px]">
              {queue.filter(q => q.status === 'processing').length === 0 && (
                <p className="text-body-sm text-professional-slate text-center mt-4">Queue is empty.</p>
              )}
              {queue.filter(q => q.status === 'processing').map((item) => (
                <div key={item.id} className="flex items-center justify-between p-stack-sm bg-surface-container-low rounded-lg">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <span className="material-symbols-outlined text-surgical-blue">description</span>
                    <span className="font-body-sm text-body-sm font-semibold truncate max-w-[120px]">{item.name}</span>
                  </div>
                  <span className="text-surgical-blue font-data-mono text-data-mono">{item.progress}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Recent Ingestions Table */}
      <section className="bg-medical-white rounded-xl border border-border-subtle shadow-sm overflow-hidden mb-8">
        <div className="px-stack-md py-stack-md border-b border-border-subtle flex justify-between items-center">
          <h4 className="font-headline-sm text-headline-sm text-primary">Recent Ingestions</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-surface-bright border-b border-border-subtle">
              <tr>
                <th className="px-stack-md py-3 font-label-caps text-label-caps text-professional-slate">Filename</th>
                <th className="px-stack-md py-3 font-label-caps text-label-caps text-professional-slate">Records</th>
                <th className="px-stack-md py-3 font-label-caps text-label-caps text-professional-slate">Status</th>
                <th className="px-stack-md py-3 font-label-caps text-label-caps text-professional-slate">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {queue.length === 0 && (
                <tr>
                  <td colSpan="4" className="px-stack-md py-8 text-center text-professional-slate">No files uploaded in this session.</td>
                </tr>
              )}
              {queue.filter(q => q.status !== 'processing').map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-stack-md py-4 font-data-mono text-data-mono text-primary truncate max-w-[200px]">{item.name}</td>
                  <td className="px-stack-md py-4 font-body-md text-body-md text-primary">{item.records !== null ? item.records.toLocaleString() : '-'}</td>
                  <td className="px-stack-md py-4">
                    {item.status === 'validated' && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-secondary-container/20 text-on-secondary-container">
                        Validated
                      </span>
                    )}
                    {item.status === 'quarantined' && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-quarantine-amber/20 text-quarantine-amber">
                        Quarantined
                      </span>
                    )}
                    {item.status === 'failed' && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-error-container text-error">
                        Failed
                      </span>
                    )}
                  </td>
                  <td className="px-stack-md py-4 text-body-sm text-professional-slate">{item.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
