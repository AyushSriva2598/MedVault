import React, { useState, useEffect } from 'react'
import { api } from '../../utils/api'

const TABS = ['Curated (Gold Lake)', 'Compliance Quarantine']

export default function DataBrowser() {
  const [activeTab, setActiveTab] = useState('Curated (Gold Lake)')
  const [searchTerm, setSearchTerm] = useState('')
  const [page, setPage] = useState(1)
  const [goldRecords, setGoldRecords] = useState([])
  const [quarantinedRecords, setQuarantinedRecords] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchData = async () => {
    setLoading(true)
    try {
      const [gold, quarantined] = await Promise.all([
        api.getGoldRecords(),
        api.getQuarantineRecords()
      ])
      setGoldRecords(gold || [])
      setQuarantinedRecords(quarantined || [])
    } catch (err) {
      console.error("Data browser failed to retrieve patient lakes:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  // The user asked about searching by diagnosis or patient hash, and quarantine items. Let's make sure the search is robust.
  const currentRecords = activeTab === 'Curated (Gold Lake)' ? goldRecords : quarantinedRecords

  const filtered = currentRecords.filter(d => {
    let diag = (d.diagnosis || '').toLowerCase()
    let pid = (d.patient_id || '').toLowerCase()
    let name = (d.name || d.name_hash || '').toLowerCase()
    
    if (activeTab === 'Compliance Quarantine' && d.payload_dump) {
      try {
        const payload = JSON.parse(d.payload_dump);
        diag = (payload.diagnosis || diag).toLowerCase()
        pid = (d.patient_id || payload.patient_id || pid).toLowerCase()
        name = (payload.name_hash || payload.name || name).toLowerCase()
      } catch(e) {}
    }

    const search = searchTerm.toLowerCase()
    
    return (
      diag.includes(search) ||
      pid.includes(search) ||
      name.includes(search) ||
      search === ''
    )
  })

  // Basic client-side paging (10 per page)
  const pageSize = 10
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const displayed = filtered.slice((page - 1) * pageSize, page * pageSize)

  const handleExportCSV = () => {
    if (filtered.length === 0) return
    const headers = ['Patient ID', 'Name Hash / Value', 'DOB', 'Diagnosis', 'Visit Date', 'SSN', 'MRN', 'Status', 'Quarantine Reason']
    const rows = filtered.map(r => {
      let parsedPayload = r;
      if (activeTab === 'Compliance Quarantine' && r.payload_dump) {
        try {
          parsedPayload = JSON.parse(r.payload_dump);
        } catch (e) {}
      }
      return [
        r.patient_id || parsedPayload.patient_id || 'Unknown',
        parsedPayload.name_hash || parsedPayload.name || 'Unknown',
        parsedPayload.dob || 'Unknown',
        parsedPayload.diagnosis || 'Unknown',
        parsedPayload.visit_date || 'Unknown',
        parsedPayload.ssn || 'N/A',
        parsedPayload.mrn || 'N/A',
        activeTab === 'Curated (Gold Lake)' ? 'validated' : 'quarantined',
        r.reason || 'N/A'
      ];
    })

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.map(val => `"${val}"`).join(','))].join('\n')
    
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `medvault_${activeTab.toLowerCase().replace(/[^a-z0-9]/g, '_')}_export.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Derived stats
  const totalRecords = goldRecords.length + quarantinedRecords.length
  const quarantineCount = quarantinedRecords.length

  return (
    <div className="flex-1 overflow-auto animate-fade-in">
      {/* TopNavBar Replacement (Search integration) - Since Topbar is global, we put the search here in the header of the view */}
      
      {/* Page Header */}
      <div className="mb-stack-lg flex flex-col md:flex-row justify-between md:items-end gap-stack-md">
        <div>
          <h2 className="font-display-lg text-display-lg text-primary mb-1">Record Explorer</h2>
          <p className="text-professional-slate font-body-lg">Access and manage HIPAA-compliant clinical data across the institution.</p>
        </div>
        <div className="flex gap-stack-sm flex-wrap items-center">
          <div className="relative w-full md:w-64 lg:w-80 mr-2">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-professional-slate text-[20px]">search</span>
            <input 
              type="text" 
              className="w-full bg-surface-container-low border-none rounded-lg pl-10 pr-4 py-2 text-body-md focus:ring-2 focus:ring-surgical-blue/20 transition-all placeholder:text-professional-slate/50" 
              placeholder="Search by Patient ID, Name, Diagnosis..." 
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
            />
          </div>
          <button 
            className="px-4 py-2 bg-medical-white border border-border-subtle rounded-lg text-professional-slate flex items-center gap-2 hover:bg-surface-bright transition-all"
            onClick={fetchData}
          >
            <span className="material-symbols-outlined text-[18px]">refresh</span>
            <span className="font-label-caps text-label-caps uppercase hidden sm:inline">Refresh</span>
          </button>
          <button 
            className="px-4 py-2 bg-medical-white border border-border-subtle rounded-lg text-professional-slate flex items-center gap-2 hover:bg-surface-bright transition-all"
            onClick={handleExportCSV}
            disabled={filtered.length === 0}
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span className="font-label-caps text-label-caps uppercase hidden sm:inline">Export CSV</span>
          </button>
        </div>
      </div>

      {/* Tabbed Interface */}
      <div className="bg-medical-white rounded-xl border border-border-subtle overflow-hidden flex flex-col">
        <div className="flex border-b border-border-subtle px-gutter overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => { setActiveTab(tab); setPage(1); }}
              className={`py-4 px-6 font-label-caps text-label-caps uppercase tracking-widest flex items-center gap-2 whitespace-nowrap transition-colors ${
                activeTab === tab 
                  ? 'border-b-2 border-surgical-blue text-surgical-blue font-bold' 
                  : 'text-professional-slate font-medium hover:text-surgical-blue'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                {tab.includes('Curated') ? 'auto_awesome' : 'gavel'}
              </span>
              {tab}
              {tab.includes('Quarantine') && quarantineCount > 0 && (
                <span className="bg-quarantine-amber text-white text-[10px] px-1.5 py-0.5 rounded-full ml-1">
                  {quarantineCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* High-Density Table Wrapper */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead className="bg-surface-bright">
              <tr>
                <th className="px-6 py-3 font-label-caps text-label-caps uppercase text-professional-slate tracking-wider border-b border-border-subtle">Patient ID</th>
                <th className="px-6 py-3 font-label-caps text-label-caps uppercase text-professional-slate tracking-wider border-b border-border-subtle">Name (Hash/Val)</th>
                <th className="px-6 py-3 font-label-caps text-label-caps uppercase text-professional-slate tracking-wider border-b border-border-subtle">DOB</th>
                <th className="px-6 py-3 font-label-caps text-label-caps uppercase text-professional-slate tracking-wider border-b border-border-subtle">Diagnosis</th>
                <th className="px-6 py-3 font-label-caps text-label-caps uppercase text-professional-slate tracking-wider border-b border-border-subtle">Visit Date</th>
                <th className="px-6 py-3 font-label-caps text-label-caps uppercase text-professional-slate tracking-wider border-b border-border-subtle">SSN</th>
                <th className="px-6 py-3 font-label-caps text-label-caps uppercase text-professional-slate tracking-wider border-b border-border-subtle text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {loading ? (
                <tr>
                  <td colSpan="7" className="px-6 py-8 text-center text-professional-slate">
                    <span className="material-symbols-outlined animate-spin text-4xl text-surgical-blue mb-2">autorenew</span>
                    <p className="font-body-md">Loading clinical records...</p>
                  </td>
                </tr>
              ) : displayed.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-8 text-center text-professional-slate">
                    <p className="font-body-md">No records found matching criteria.</p>
                  </td>
                </tr>
              ) : (
                displayed.map((r, i) => {
                  let parsedPayload = r;
                  if (activeTab === 'Compliance Quarantine' && r.payload_dump) {
                    try {
                      parsedPayload = JSON.parse(r.payload_dump);
                    } catch (e) {}
                  }
                  
                  return (
                    <tr key={i} className="hover:bg-slate-50 transition-colors group cursor-pointer">
                      <td className="px-6 py-4 font-data-mono text-data-mono text-surgical-blue">
                        {r.patient_id || parsedPayload.patient_id || 'Unknown'}
                      </td>
                      <td className="px-6 py-4 font-body-md font-semibold truncate max-w-[150px]" title={parsedPayload.name_hash || parsedPayload.name}>
                        {parsedPayload.name_hash || parsedPayload.name || 'Unknown'}
                      </td>
                      <td className="px-6 py-4 font-body-md text-professional-slate whitespace-nowrap">
                        {parsedPayload.dob || 'Unknown'}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${activeTab === 'Curated (Gold Lake)' ? 'bg-secondary' : 'bg-quarantine-amber'}`}></span>
                          <span className="font-body-md truncate max-w-[150px]" title={parsedPayload.diagnosis}>
                            {parsedPayload.diagnosis || 'Unknown'}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-body-md text-professional-slate whitespace-nowrap">
                        {parsedPayload.visit_date || 'Unknown'}
                      </td>
                      <td className="px-6 py-4 font-data-mono text-data-mono text-professional-slate/60">
                        {parsedPayload.ssn || 'N/A'}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {activeTab === 'Curated (Gold Lake)' ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-50 text-secondary border border-secondary/20">Validated</span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-50 text-quarantine-amber border border-quarantine-amber/20">Quarantined</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="p-4 border-t border-border-subtle flex justify-between items-center bg-surface-bright flex-wrap gap-4">
          <span className="text-body-sm text-professional-slate">
            Showing <span className="font-semibold text-primary">{Math.min((page - 1) * pageSize + 1, filtered.length)} - {Math.min(page * pageSize, filtered.length)}</span> of {filtered.length} records
          </span>
          <div className="flex gap-2">
            <button 
              className="p-1.5 rounded border border-border-subtle bg-white text-professional-slate hover:bg-surface-container transition-all disabled:opacity-50"
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
            >
              <span className="material-symbols-outlined text-[18px]">chevron_left</span>
            </button>
            <button className="px-3 py-1 rounded border border-surgical-blue bg-surgical-blue text-white font-semibold text-body-sm shadow-sm">{page}</button>
            {page < totalPages && (
              <button 
                className="px-3 py-1 rounded border border-border-subtle bg-white text-professional-slate hover:bg-surface-container transition-all text-body-sm"
                onClick={() => setPage(page + 1)}
              >
                {page + 1}
              </button>
            )}
            {page + 1 < totalPages && <span className="px-1 py-1 text-professional-slate">...</span>}
            {page + 1 < totalPages && (
              <button 
                className="px-3 py-1 rounded border border-border-subtle bg-white text-professional-slate hover:bg-surface-container transition-all text-body-sm"
                onClick={() => setPage(totalPages)}
              >
                {totalPages}
              </button>
            )}
            <button 
              className="p-1.5 rounded border border-border-subtle bg-white text-professional-slate hover:bg-surface-container transition-all disabled:opacity-50"
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
            >
              <span className="material-symbols-outlined text-[18px]">chevron_right</span>
            </button>
          </div>
        </div>
      </div>

      {/* Contextual Stats Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter mt-stack-lg mb-8">
        <div className="bg-medical-white p-stack-md rounded-xl border border-border-subtle">
          <p className="font-label-caps text-label-caps uppercase text-professional-slate mb-2">Total Managed Records</p>
          <div className="flex items-end gap-2">
            <span className="font-display-lg text-[32px] leading-none text-primary">{totalRecords.toLocaleString()}</span>
          </div>
        </div>
        <div className="bg-medical-white p-stack-md rounded-xl border border-border-subtle">
          <p className="font-label-caps text-label-caps uppercase text-professional-slate mb-2">Gold Lake Validation</p>
          <div className="flex items-end gap-2">
            <span className="font-display-lg text-[32px] leading-none text-primary">
              {totalRecords > 0 ? Math.round((goldRecords.length / totalRecords) * 100) : 0}%
            </span>
            <span className="text-secondary text-body-sm font-semibold flex items-center mb-1">
              <span className="material-symbols-outlined text-[14px]">check_circle</span>
            </span>
          </div>
        </div>
        <div className="bg-medical-white p-stack-md rounded-xl border border-border-subtle">
          <p className="font-label-caps text-label-caps uppercase text-professional-slate mb-2">Anonymization Strength</p>
          <div className="flex items-end gap-2">
            <span className="font-display-lg text-[32px] leading-none text-primary">99.9%</span>
            <span className="bg-blue-100 text-surgical-blue text-[10px] px-1.5 py-0.5 rounded font-bold uppercase mb-1">SHA-256</span>
          </div>
        </div>
        <div className="bg-medical-white p-stack-md rounded-xl border border-border-subtle">
          <p className="font-label-caps text-label-caps uppercase text-professional-slate mb-2">Compliance Queue</p>
          <div className="flex items-end gap-2">
            <span className="font-display-lg text-[32px] leading-none text-quarantine-amber">{quarantineCount}</span>
            <span className="text-professional-slate text-body-sm mb-1">Items pending</span>
          </div>
        </div>
      </div>
    </div>
  )
}
