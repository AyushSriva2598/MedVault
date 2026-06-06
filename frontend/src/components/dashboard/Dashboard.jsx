import React, { useState, useEffect } from 'react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { api } from '../../utils/api'

function AnimatedCounter({ value, duration = 1200 }) {
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    let start = 0
    const end = typeof value === 'string' ? parseFloat(value.replace(/,/g, '')) : value
    if (isNaN(end)) { setDisplay(value); return }
    const step = end / (duration / 16)
    const timer = setInterval(() => {
      start += step
      if (start >= end) { setDisplay(end); clearInterval(timer) }
      else setDisplay(Math.floor(start))
    }, 16)
    return () => clearInterval(timer)
  }, [value])
  return <>{typeof value === 'string' && value.includes('.') ? display.toFixed(1) : display.toLocaleString()}</>
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-primary-container p-2 rounded text-white text-xs">
      <p>Day {label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>{p.name}: {p.value}</p>
      ))}
    </div>
  )
}

export default function Dashboard({ userRole }) {
  const [metrics, setMetrics] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const data = await api.getMetrics()
        setMetrics(data)
      } catch (err) {
        console.error("Dashboard failed to retrieve live metrics stream", err)
      } finally {
        setLoading(false)
      }
    }
    fetchMetrics()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-professional-slate">
        <span className="material-symbols-outlined animate-spin mr-2">sync</span>
        Establishing live clinical telemetry sync...
      </div>
    )
  }

  const {
    total_records = 0,
    quarantined_records = 0,
    compliance_score = 100.0,
    recent_activity = [],
    pipeline_activity = []
  } = metrics || {}

  return (
    <div className="animate-fade-in">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter mb-gutter">
        {/* KPI 1: Total Ingested Records */}
        <div className="bg-medical-white p-stack-md rounded-lg clinical-shadow border border-border-subtle relative overflow-hidden group">
          <div className="flex justify-between items-start mb-2">
            <span className="text-label-caps font-label-caps text-professional-slate uppercase">Total Ingested Records</span>
            <span className="material-symbols-outlined text-surgical-blue opacity-20 group-hover:opacity-100 transition-opacity">storage</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-display-lg text-display-lg text-primary">
              <AnimatedCounter value={total_records} />
            </span>
            <span className="text-body-sm text-secondary flex items-center">
              <span className="material-symbols-outlined text-sm">arrow_upward</span>
              14%
            </span>
          </div>
          <div className="mt-4 h-1 w-full bg-surface-container rounded-full overflow-hidden">
            <div className="h-full bg-surgical-blue w-[85%]"></div>
          </div>
        </div>

        {/* KPI 2: Active Quarantine Count */}
        <div className="bg-medical-white p-stack-md rounded-lg clinical-shadow border border-border-subtle relative overflow-hidden group">
          <div className="flex justify-between items-start mb-2">
            <span className="text-label-caps font-label-caps text-professional-slate uppercase">Active Quarantine Count</span>
            <span className="material-symbols-outlined text-quarantine-amber opacity-20 group-hover:opacity-100 transition-opacity">warning</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-display-lg text-display-lg text-primary">
              <AnimatedCounter value={quarantined_records} />
            </span>
            <span className="text-body-sm text-error-crimson flex items-center">
              <span className="material-symbols-outlined text-sm">priority_high</span>
              Manual Review
            </span>
          </div>
          <div className="mt-4 h-1 w-full bg-surface-container rounded-full overflow-hidden">
            <div className="h-full bg-quarantine-amber w-[40%]"></div>
          </div>
        </div>

        {/* KPI 3: Compliance Score */}
        <div className="bg-medical-white p-stack-md rounded-lg clinical-shadow border border-border-subtle relative overflow-hidden group">
          <div className="flex justify-between items-start mb-2">
            <span className="text-label-caps font-label-caps text-professional-slate uppercase">Compliance Score</span>
            <span className="material-symbols-outlined text-secondary opacity-20 group-hover:opacity-100 transition-opacity">cloud_done</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-display-lg text-display-lg text-primary">
              <AnimatedCounter value={String(compliance_score)} />%
            </span>
            <span className="text-body-sm text-professional-slate">PII Masking</span>
          </div>
          <div className="mt-4 h-1 w-full bg-surface-container rounded-full overflow-hidden">
            <div className="h-full bg-secondary" style={{ width: `${compliance_score}%` }}></div>
          </div>
        </div>
      </div>

      {/* Bento Layout: Chart and Live Feed */}
      <div className="grid grid-cols-12 gap-gutter">
        {/* Main Chart Area */}
        <div className="col-span-12 lg:col-span-8 bg-medical-white p-stack-lg rounded-lg clinical-shadow border border-border-subtle">
          <div className="flex justify-between items-center mb-stack-lg">
            <h3 className="font-headline-sm text-headline-sm text-primary">Data Ingestion Volume Over Time</h3>
            <div className="flex gap-2">
              <button className="px-3 py-1 text-label-caps font-label-caps bg-surface-container-low text-surgical-blue rounded">24H</button>
              <button className="px-3 py-1 text-label-caps font-label-caps text-professional-slate hover:bg-surface-container-low transition-colors rounded">7D</button>
              <button className="px-3 py-1 text-label-caps font-label-caps text-professional-slate hover:bg-surface-container-low transition-colors rounded">30D</button>
            </div>
          </div>
          <div className="h-64 w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={pipeline_activity}>
                <defs>
                  <linearGradient id="gradUploads" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563EB" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradValidated" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#006c49" stopOpacity={0.15} />
                    <stop offset="100%" stopColor="#006c49" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" vertical={false} />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#76777d', fontSize: 11 }} interval={4} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#76777d', fontSize: 11 }} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="uploads" name="Uploads" stroke="#2563EB" strokeWidth={2} fill="url(#gradUploads)" />
                <Area type="monotone" dataKey="validated" name="Validated" stroke="#006c49" strokeWidth={2} fill="url(#gradValidated)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Live Pipeline Activity Feed */}
        <div className="col-span-12 lg:col-span-4 bg-medical-white rounded-lg clinical-shadow border border-border-subtle flex flex-col">
          <div className="p-stack-md border-b border-border-subtle bg-surface-bright flex justify-between items-center rounded-t-lg">
            <h3 className="font-headline-sm text-headline-sm text-primary">Live Pipeline Activity</h3>
            <span className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary"></span>
              </span>
              <span className="text-label-caps font-label-caps text-secondary">LIVE</span>
            </span>
          </div>
          <div className="p-stack-md flex-1 overflow-y-auto space-y-4 max-h-[400px]">
            {recent_activity.map((file, i) => {
              const isAws = !!file.is_aws_trace;
              let icon = 'check_circle';
              let iconColor = 'text-secondary';
              
              if (isAws) {
                const nameUpper = file.name.toUpperCase();
                if (nameUpper.includes('S3')) {
                  icon = 'cloud';
                  iconColor = file.status === 'error' ? 'text-error-crimson' : 'text-surgical-blue';
                } else if (nameUpper.includes('DYNAMODB')) {
                  icon = 'database';
                  iconColor = file.status === 'error' ? 'text-error-crimson' : 'text-secondary';
                } else if (nameUpper.includes('LAMBDA')) {
                  icon = 'bolt';
                  iconColor = file.status === 'error' ? 'text-error-crimson' : 'text-quarantine-amber';
                } else if (nameUpper.includes('ATHENA')) {
                  icon = 'analytics';
                  iconColor = file.status === 'error' ? 'text-error-crimson' : 'text-indigo-500';
                } else if (nameUpper.includes('IAM')) {
                  icon = 'shield';
                  iconColor = file.status === 'error' ? 'text-error-crimson' : 'text-purple-500';
                } else {
                  icon = 'terminal';
                  iconColor = file.status === 'error' ? 'text-error-crimson' : 'text-professional-slate';
                }
              } else {
                icon = file.status === 'validated' ? 'check_circle' : 'warning';
                iconColor = file.status === 'validated' ? 'text-secondary' : 'text-quarantine-amber';
              }
              
              return (
                <div key={i} className="flex gap-3 border-b border-border-subtle pb-3 last:border-b-0 last:pb-0">
                  <div className="mt-1 flex-shrink-0">
                    <span className={`material-symbols-outlined text-lg ${iconColor}`}>
                      {icon}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    {isAws ? (
                      <>
                        <p className="text-body-md font-semibold text-primary font-mono text-xs break-all leading-tight">{file.name}</p>
                        <p className="text-body-sm text-professional-slate mt-0.5 leading-normal">{file.details}</p>
                      </>
                    ) : (
                      <>
                        <p className="text-body-md font-semibold text-primary">Ingestion of {file.name} {file.status === 'validated' ? 'Succeeded' : 'Requires Review'}</p>
                        <p className="text-body-sm text-professional-slate mt-0.5">{file.records.toLocaleString()} records processed</p>
                      </>
                    )}
                    <span className="text-[10px] font-data-mono text-professional-slate uppercase block mt-1">{file.time}</span>
                  </div>
                </div>
              );
            })}
            {recent_activity.length === 0 && (
              <div className="text-center text-body-sm text-professional-slate py-8">
                No active clinical ingestion pipelines executed yet.
              </div>
            )}
          </div>
          <div className="p-stack-md border-t border-border-subtle bg-surface-container-low rounded-b-lg">
            <button className="w-full text-center text-label-caps font-label-caps text-surgical-blue hover:underline">View All Pipeline Logs</button>
          </div>
        </div>
      </div>

      {/* Recent Records Table */}
      <div className="mt-gutter bg-medical-white rounded-lg clinical-shadow border border-border-subtle overflow-hidden mb-8">
        <div className="p-stack-md flex justify-between items-center border-b border-border-subtle">
          <h3 className="font-headline-sm text-headline-sm text-primary">Recent Data Streams</h3>
          <div className="flex gap-2">
            <div className="relative">
              <input type="text" placeholder="Filter by source..." className="pl-8 pr-4 py-1.5 bg-surface-container-low border border-border-subtle rounded-md text-body-sm focus:ring-2 focus:ring-surgical-blue/20 outline-none w-48" />
              <span className="material-symbols-outlined absolute left-2 top-1.5 text-professional-slate text-lg">search</span>
            </div>
            <button className="flex items-center gap-1 px-3 py-1.5 border border-border-subtle rounded-md text-body-sm hover:bg-surface-bright transition-colors">
              <span className="material-symbols-outlined text-lg">filter_list</span>
              <span>Sort</span>
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-border-subtle">
              <tr>
                <th className="px-stack-md py-3 text-label-caps font-label-caps text-professional-slate uppercase">Source Provider / File</th>
                <th className="px-stack-md py-3 text-label-caps font-label-caps text-professional-slate uppercase">Type</th>
                <th className="px-stack-md py-3 text-label-caps font-label-caps text-professional-slate uppercase">Time</th>
                <th className="px-stack-md py-3 text-label-caps font-label-caps text-professional-slate uppercase">Volume</th>
                <th className="px-stack-md py-3 text-label-caps font-label-caps text-professional-slate uppercase">User</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {recent_activity.map((file, i) => (
                <tr key={i} className="hover:bg-blue-50/30 transition-colors group">
                  <td className="px-stack-md py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded bg-surgical-blue/10 flex items-center justify-center text-surgical-blue font-bold">
                        {file.name.substring(0, 2).toUpperCase()}
                      </div>
                      <span className="font-semibold text-primary">{file.name}</span>
                    </div>
                  </td>
                  <td className="px-stack-md py-4">
                    <span className="px-2 py-1 bg-surface-container-highest text-professional-slate text-[10px] font-bold rounded uppercase">
                      {file.status}
                    </span>
                  </td>
                  <td className="px-stack-md py-4 text-body-sm text-professional-slate font-data-mono">{file.time}</td>
                  <td className="px-stack-md py-4 text-body-sm font-semibold">{file.records.toLocaleString()} Recs</td>
                  <td className="px-stack-md py-4 text-body-sm text-professional-slate">{file.user}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
