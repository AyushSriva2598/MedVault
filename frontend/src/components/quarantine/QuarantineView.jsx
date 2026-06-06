import React, { useState, useEffect } from 'react'
import { AlertTriangle, ChevronDown, ChevronUp, RefreshCw, Download, Trash2, FileWarning, XCircle } from 'lucide-react'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import { api } from '../../utils/api'

export default function QuarantineView() {
  const [expanded, setExpanded] = useState(0)
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)

  const [visibleCount, setVisibleCount] = useState(100)

  const fetchQuarantined = async () => {
    setLoading(true)
    try {
      const data = await api.getQuarantineRecords()
      setRecords(data || [])
    } catch (err) {
      console.error("Failed to query quarantine records:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchQuarantined()
  }, [])

  if (loading) {
    return (
      <div className="dashboard-loading">
        <span className="spinner" />
        <p className="loading-text text-muted">Retrieving compliance quarantine vault...</p>
      </div>
    )
  }

  // Group quarantined entries by file source to match the visual architecture
  const fileGroupsMap = {}
  records.forEach(rec => {
    const fn = rec.file_origin || rec.source_file || 'manual_ingestion_payload.csv'
    if (!fn.endsWith('.csv')) return; // KEEP CSV ONLY!
    
    if (!fileGroupsMap[fn]) {
      fileGroupsMap[fn] = {
        name: fn,
        errors: 0,
        uploadedBy: rec.uploaded_by || 'clinical_portal',
        timeAgo: rec.timestamp ? new Date(rec.timestamp).toLocaleTimeString() : 'Recent Ingestion',
        details: []
      }
    }
    
    let parsedPayload = {};
    if (rec.payload_dump) {
      try {
        parsedPayload = JSON.parse(rec.payload_dump);
      } catch (e) {}
    }
    
    fileGroupsMap[fn].errors += 1
    fileGroupsMap[fn].details.push({
      row: rec.patient_id !== 'Unknown' && rec.patient_id ? rec.patient_id : (parsedPayload.patient_id || rec.row_index || 'N/A'),
      error: rec.reason || rec.validation_error || 'Record contains malformed syntax keys',
      severity: 'critical'
    })
  })

  const quarantineFiles = Object.values(fileGroupsMap)

  // Build error distribution dynamically
  const errorCounts = {}
  let totalErrors = 0
  records.forEach(rec => {
    const fn = rec.file_origin || rec.source_file || 'manual_ingestion_payload.csv'
    if (!fn.endsWith('.csv')) return; // KEEP CSV ONLY!
    
    const err = rec.reason || rec.validation_error || 'Malformed Field'
    const shortErr = err.split(':')[0] || 'Validation Blocker'
    errorCounts[shortErr] = (errorCounts[shortErr] || 0) + 1
    totalErrors += 1
  })

  const colors = ['#f38764', '#ffb59e', '#4fdbc8', '#c0c6db', '#a3b8cc']
  const errorDist = Object.entries(errorCounts).map(([name, count], index) => ({
    name,
    value: Math.round((count / (totalErrors || 1)) * 100),
    color: colors[index % colors.length]
  }))

  const handleClearAll = async () => {
    if (window.confirm("Are you sure you want to clear the compliance quarantine locker?")) {
      try {
        await api.clearQuarantine()
        fetchQuarantined()
      } catch (err) {
        alert("Failed to clear vault: " + err.message)
      }
    }
  }

  return (
    <div className="flex flex-col lg:flex-row gap-stack-lg flex-1 overflow-auto animate-fade-in p-6 bg-surface">
      <div className="flex-1 flex flex-col gap-stack-md">
        {/* Header */}
        <div>
          <h2 className="font-display-lg text-display-lg text-primary mb-1">Compliance Quarantine Locker</h2>
          <p className="text-professional-slate font-body-lg">Failed schemas isolated during ingestion pipeline cycles</p>
        </div>

        {/* Alert Banner */}
        <div className="flex items-center gap-3 p-4 rounded-lg bg-error-crimson/10 border border-error-crimson/20 text-error-crimson animate-fade-in">
          <AlertTriangle size={20} className="flex-shrink-0" />
          <span className="font-body-md">
            <strong>{quarantineFiles.length} file streams</strong> pending review — 
            <strong> {records.length} quarantined patient records</strong> detected
          </span>
        </div>

        {/* File Cards */}
        {quarantineFiles.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4 rounded-xl border border-dashed border-border-subtle bg-surface-bright text-center animate-scale-in">
            <span className="text-5xl mb-4">🛡️</span>
            <h3 className="font-display-md text-display-sm text-primary mb-2">No Compliance Incidents Found</h3>
            <p className="text-professional-slate max-w-md font-body-md">All active clinical records parsed the hashing validation criteria successfully!</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {quarantineFiles.map((file, i) => (
              <div key={i} className="border border-border-subtle rounded-xl bg-surface-bright overflow-hidden transition-all shadow-sm">
                <button
                  className="w-full text-left p-5 flex justify-between items-center bg-surface-container/30 hover:bg-surface-container/50 transition-colors"
                  onClick={() => {
                    setExpanded(expanded === i ? -1 : i)
                    setVisibleCount(100)
                  }}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-quarantine-amber/10 flex items-center justify-center text-quarantine-amber">
                      <FileWarning size={22} />
                    </div>
                    <div>
                      <span className="block font-data-mono text-data-mono text-primary text-base font-semibold">{file.name}</span>
                      <span className="block text-professional-slate font-body-sm text-xs mt-0.5">
                        Ingested by: {file.uploadedBy} • {file.timeAgo}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-rose-50 text-error-crimson border border-error-crimson/20">
                      {file.errors} violations
                    </span>
                    {expanded === i ? <ChevronUp size={18} className="text-professional-slate" /> : <ChevronDown size={18} className="text-professional-slate" />}
                  </div>
                </button>

                {expanded === i && (
                  <div className="p-5 border-t border-border-subtle bg-white/50 animate-fade-in">
                    <div className="overflow-x-auto rounded-lg border border-border-subtle">
                      <table className="w-full text-left border-collapse min-w-[600px]">
                        <thead>
                          <tr className="bg-surface-container/20">
                            <th className="px-6 py-3 font-label-caps text-label-caps uppercase text-professional-slate tracking-wider border-b border-border-subtle">Record Index (Patient ID)</th>
                            <th className="px-6 py-3 font-label-caps text-label-caps uppercase text-professional-slate tracking-wider border-b border-border-subtle">Validation Compliance Violation Description</th>
                            <th className="px-6 py-3 font-label-caps text-label-caps uppercase text-professional-slate tracking-wider border-b border-border-subtle text-right">Severity</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle bg-white">
                          {file.details.slice(0, visibleCount).map((d, j) => (
                            <tr key={j} className="hover:bg-slate-50 transition-colors">
                              <td className="px-6 py-4 font-data-mono text-data-mono text-primary">{d.row}</td>
                              <td className="px-6 py-4 font-body-md text-on-surface">{d.error}</td>
                              <td className="px-6 py-4 text-right">
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-rose-50 text-error-crimson border border-error-crimson/20">
                                  {d.severity}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    
                    {file.details.length > visibleCount && (
                      <div className="text-center mt-5">
                        <button 
                          className="px-4 py-2 rounded-lg border border-border-subtle bg-white text-professional-slate font-semibold text-body-sm shadow-sm hover:bg-surface-container transition-all"
                          onClick={() => setVisibleCount(visibleCount + 100)}
                        >
                          Show 100 more (Showing {visibleCount} of {file.details.length})
                        </button>
                      </div>
                    )}

                    <div className="flex gap-3 justify-end mt-5 pt-4 border-t border-border-subtle">
                      <button className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border-subtle bg-white text-professional-slate font-semibold text-body-sm shadow-sm hover:bg-surface-container transition-all" onClick={fetchQuarantined}>
                        <RefreshCw size={14} /> Sync Status
                      </button>
                      <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-error-crimson text-white font-semibold text-body-sm shadow-sm hover:bg-error-crimson/95 transition-all" onClick={handleClearAll}>
                        <Trash2 size={14} /> Flush isolated records
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Error Summary Sidebar */}
      <div className="w-full lg:w-80 flex flex-col gap-4 animate-slide-in">
        <div className="border border-border-subtle rounded-xl bg-surface-bright p-5 shadow-sm">
          <h3 className="font-display-md text-display-sm text-primary mb-4 border-b border-border-subtle pb-2">Compliance Violations</h3>
          {errorDist.length > 0 ? (
            <div className="flex flex-col items-center">
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie
                    data={errorDist}
                    cx="50%" cy="50%"
                    innerRadius={45} outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                    strokeWidth={0}
                  >
                    {errorDist.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: '#191f2f', border: 'none', borderRadius: 8, color: '#dde2f8', fontSize: 13 }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="w-full mt-4 flex flex-col gap-2">
                {errorDist.map((d, i) => (
                  <div key={i} className="flex justify-between items-center text-sm font-medium">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />
                      <span className="text-professional-slate truncate max-w-[150px]">{d.name}</span>
                    </div>
                    <span className="font-data-mono text-data-mono text-primary">{d.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-professional-slate">
              <p className="font-body-md">No visual violations to diagram.</p>
            </div>
          )}
          <div className="flex items-center gap-2 mt-6 pt-4 border-t border-border-subtle text-error-crimson">
            <XCircle size={16} className="flex-shrink-0" />
            <span className="font-body-md text-sm font-semibold">Safety constraint: <strong>Zero PII leaks</strong></span>
          </div>
        </div>
      </div>
    </div>
  )
}
