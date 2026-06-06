import React, { useState } from 'react'

const VIEW_TITLES = {
  dashboard: 'Clinical Overview',
  upload: 'Data Ingestion',
  browser: 'Record Explorer',
  quarantine: 'Compliance Quarantine',
  analytics: 'SQL Analytics',
  settings: 'System Configuration',
}

export default function Topbar({ activeView, user }) {
  const [showDropdown, setShowDropdown] = useState(false)

  return (
    <header className="flex justify-between items-center bg-medical-white p-stack-md rounded-lg clinical-shadow border border-border-subtle">
      <div>
        <h2 className="font-headline-md text-headline-md text-primary">{VIEW_TITLES[activeView] || 'MedVault'}</h2>
        <div className="flex items-center gap-2 mt-1">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary"></span>
          </span>
          <p className="text-body-sm text-professional-slate">System Status: All pipelines operational</p>
        </div>
      </div>
      
      <div className="flex items-center gap-6">
        <div className="relative">
          <input 
            type="text" 
            placeholder="Search records, files..." 
            className="pl-9 pr-4 py-2 bg-surface-container-low border border-border-subtle rounded-md text-body-sm focus:ring-2 focus:ring-surgical-blue/20 outline-none w-64"
          />
          <span className="material-symbols-outlined absolute left-2 top-2 text-professional-slate">search</span>
        </div>

        <div className="relative">
          <span className="material-symbols-outlined text-professional-slate p-2 hover:bg-surface-container transition-colors rounded-full cursor-pointer">notifications</span>
          <span className="absolute top-1 right-2 w-2 h-2 bg-error-crimson rounded-full"></span>
        </div>
        
        <div className="flex items-center gap-3 border-l border-border-subtle pl-6">
          <div className="text-right hidden md:block">
            <p className="text-body-md font-semibold text-primary">{user?.name || 'Admin User'}</p>
            <p className="text-[10px] font-label-caps text-professional-slate uppercase">{user?.role || 'System Admin'}</p>
          </div>
          <div className="h-10 w-10 rounded-full border-2 border-surgical-blue p-0.5 bg-surface-container-low flex items-center justify-center text-surgical-blue font-bold">
            {user?.name ? user.name.split(' ').map(n => n[0]).join('') : 'AU'}
          </div>
        </div>
      </div>
    </header>
  )
}
