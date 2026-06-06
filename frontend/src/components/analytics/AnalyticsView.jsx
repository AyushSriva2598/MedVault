import React, { useState, useEffect } from 'react'
import { api } from '../../utils/api'

const PRESET_QUERIES = [
  {
    name: 'Top Diagnoses',
    sql: 'SELECT diagnosis, COUNT(*) as count FROM patient_records GROUP BY diagnosis ORDER BY count DESC'
  },
  {
    name: 'Recent Visits',
    sql: 'SELECT name_hash, patient_id, diagnosis, visit_date FROM patient_records ORDER BY visit_date DESC LIMIT 50'
  },
  {
    name: 'Timeline Logs',
    sql: 'SELECT visit_date, COUNT(*) as daily_visits FROM patient_records GROUP BY visit_date ORDER BY visit_date ASC'
  },
  {
    name: 'PII Access Audit (RBAC Demo)',
    sql: 'SELECT patient_name, mrn, ssn, diagnosis, visit_date FROM patient_records LIMIT 50'
  }
]

export default function AnalyticsView() {
  const [sql, setSql] = useState(PRESET_QUERIES[0].sql)
  const [queryResult, setQueryResult] = useState(null)
  const [queryLoading, setQueryLoading] = useState(false)
  const [queryError, setQueryError] = useState('')
  const [loading, setLoading] = useState(true)
  const [execTime, setExecTime] = useState(0)
  const [filterText, setFilterText] = useState('')

  const executeSQL = async (e, customSql = sql) => {
    if (e) e.preventDefault()
    setQueryLoading(true)
    setQueryError('')
    const start = performance.now()
    try {
      const res = await api.runQuery(customSql)
      setQueryResult(res)
    } catch (err) {
      setQueryError(err.message || 'Athena query engine error')
      setQueryResult(null)
    } finally {
      setExecTime(((performance.now() - start) / 1000).toFixed(2))
      setQueryLoading(false)
    }
  }

  useEffect(() => {
    // Initial run
    executeSQL()
    setLoading(false)
  }, [])

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-background text-professional-slate p-8">
        <span className="material-symbols-outlined animate-spin text-4xl text-surgical-blue mb-4">autorenew</span>
        <p className="font-body-md">Establishing live secure analytics telemetry...</p>
      </div>
    )
  }

  const handleExportCSV = () => {
    if (!queryResult || !queryResult.rows || queryResult.rows.length === 0) return
    const headers = queryResult.columns
    const rows = queryResult.rows.map(r => headers.map((h, i) => Array.isArray(r) ? r[i] : (r[h] ?? '')))

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.map(val => `"${val}"`).join(','))].join('\n')
    
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `medvault_query_export.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Backend returns rows as arrays [[val1, val2, ...], ...] — convert to keyed objects
  const rowObjects = queryResult?.rows?.map(row =>
    Array.isArray(row)
      ? Object.fromEntries((queryResult.columns || []).map((col, i) => [col, row[i]]))
      : row
  ) || []

  let filteredRows = rowObjects.filter(row => {
    if (!filterText) return true
    return Object.values(row).some(val => String(val ?? '').toLowerCase().includes(filterText.toLowerCase()))
  })

  return (
    <div className="flex-1 flex flex-col bg-background overflow-hidden animate-fade-in">
      {/* SQL Editor Header / Breadcrumbs */}
      <div className="px-margin-desktop py-stack-md flex flex-wrap justify-between items-center bg-medical-white border-b border-border-subtle gap-4">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-professional-slate">storage</span>
          <div className="flex items-center font-label-caps text-label-caps">
            <span className="text-professional-slate">Athena</span>
            <span className="mx-2 text-outline-variant">/</span>
            <span className="text-surgical-blue font-bold">prod_clinical_v2</span>
          </div>
        </div>
        <div className="flex items-center gap-gutter flex-wrap">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1 text-on-surface-variant font-label-caps text-label-caps">
              <span className="w-2 h-2 rounded-full bg-secondary"></span>
              Live Engine
            </span>
            <span className="text-outline-variant hidden sm:inline">|</span>
            <span className="text-on-surface-variant font-label-caps text-label-caps hidden sm:inline">AWS Parquet</span>
          </div>
          <button 
            onClick={(e) => executeSQL(e)}
            disabled={queryLoading}
            className="flex items-center gap-2 bg-surgical-blue text-white px-4 py-2 rounded-lg font-semibold hover:bg-opacity-90 active:scale-95 transition-all disabled:opacity-50"
          >
            {queryLoading ? (
              <span className="material-symbols-outlined animate-spin">sync</span>
            ) : (
              <span className="material-symbols-outlined">play_arrow</span>
            )}
            {queryLoading ? 'Running...' : 'Run Query'}
          </button>
        </div>
      </div>

      {/* Resizable Split Layout equivalent (Flex column) */}
      <div className="flex-1 flex flex-col min-h-0">
        
        {/* Top Section: Editor */}
        <div className="h-1/2 flex flex-col border-b border-border-subtle">
          <div className="bg-[#1E293B] px-4 py-2 border-b border-[#334155] flex justify-between items-center">
            <div className="flex gap-4">
              <span className="text-white font-label-caps text-label-caps flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px]">code</span>
                query_editor.sql
              </span>
            </div>
            <div className="flex gap-2">
              <select 
                className="bg-[#334155] text-white text-xs border-none rounded px-2 py-1 mr-2"
                onChange={(e) => {
                  setSql(e.target.value)
                  executeSQL(null, e.target.value)
                }}
              >
                <option value="" disabled>Load Preset Query...</option>
                {PRESET_QUERIES.map((q, i) => (
                  <option key={i} value={q.sql}>{q.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex-1 bg-[#0F172A] text-[#E2E8F0] p-0 font-data-mono text-data-mono overflow-auto relative flex">
            {/* Simple textarea pretending to be an editor, combined with line numbers */}
            <div className="text-[#475569] text-right select-none opacity-50 p-stack-md pt-[18px] min-w-[40px] bg-[#0B1120] border-r border-[#1E293B]">
              {sql.split('\n').map((_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <textarea
              className="flex-1 bg-transparent text-[#E2E8F0] p-stack-md font-data-mono text-data-mono border-none focus:ring-0 resize-none w-full h-full whitespace-pre"
              value={sql}
              onChange={(e) => setSql(e.target.value)}
              spellCheck={false}
              style={{ lineHeight: '1.5', outline: 'none' }}
            />
          </div>
        </div>

        {/* Bottom Section: Results Grid */}
        <div className="h-1/2 flex flex-col min-h-0 bg-medical-white">
          <div className="px-margin-desktop py-stack-md flex flex-wrap justify-between items-center border-b border-border-subtle sticky top-0 bg-medical-white z-10 gap-4">
            <div className="flex items-center gap-4 flex-wrap">
              <h2 className="font-headline-sm text-headline-sm text-on-surface">Query Results</h2>
              {queryResult && (
                <>
                  <span className="px-2 py-0.5 bg-surface-container-low text-professional-slate rounded font-label-caps text-label-caps">
                    {queryResult.rows?.length || 0} Rows returned
                  </span>
                  <span className="text-outline-variant text-body-sm">Execution time: {execTime}s</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-stack-md flex-wrap">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-outline">search</span>
                <input 
                  type="text"
                  className="pl-10 pr-4 py-1.5 border border-border-subtle rounded-lg text-body-md focus:ring-2 focus:ring-surgical-blue focus:border-surgical-blue w-full sm:w-64" 
                  placeholder="Filter results..." 
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                />
              </div>
              <button 
                onClick={handleExportCSV}
                className="flex items-center gap-2 border border-border-subtle px-4 py-1.5 rounded-lg text-professional-slate hover:bg-surface-bright transition-all font-semibold whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]">download</span>
                <span className="hidden sm:inline">Export CSV</span>
              </button>
            </div>
          </div>
          
          {/* Table Scroll Area */}
          <div className="flex-1 overflow-auto px-margin-desktop bg-medical-white">
            {queryError && (
              <div className="p-stack-md mt-4 bg-error-container text-error rounded-lg border border-error/20 flex gap-2">
                <span className="material-symbols-outlined">error</span>
                <div>
                  <p className="font-bold">Query Error</p>
                  <p className="text-body-sm">{queryError}</p>
                </div>
              </div>
            )}
            
            {!queryError && !queryResult && !queryLoading && (
              <div className="flex items-center justify-center h-full text-professional-slate">
                <p className="font-body-md">Run a query to see results here.</p>
              </div>
            )}

            {!queryError && queryResult && (
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead className="sticky top-0 bg-medical-white z-10">
                  <tr>
                    {queryResult.columns?.map(col => (
                      <th key={col} className="py-3 px-4 bg-surface-container-low text-label-caps font-label-caps text-professional-slate border-b border-border-subtle whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {filteredRows.map((row, i) => (
                    <tr key={i} className="hover:bg-blue-50/30 transition-colors">
                      {queryResult.columns?.map(col => (
                        <td key={col} className={`py-3 px-4 ${typeof row[col] === 'number' ? 'font-data-mono text-data-mono' : 'font-body-md'} text-on-surface truncate max-w-[250px]`}>
                          {row[col] !== null ? String(row[col]) : 'NULL'}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {filteredRows.length === 0 && (
                    <tr>
                      <td colSpan={queryResult.columns?.length || 1} className="py-8 text-center text-professional-slate">
                        No results found matching filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
