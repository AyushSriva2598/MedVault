import React from 'react'

const NAV_ITEMS = [
  { id: 'dashboard',  icon: 'dashboard',       label: 'Dashboard' },
  { id: 'upload',     icon: 'upload_file',     label: 'Ingestion' },
  { id: 'browser',    icon: 'database',        label: 'Records' },
  { id: 'quarantine', icon: 'coronavirus',     label: 'Quarantine', badge: true },
  { id: 'analytics',  icon: 'terminal',        label: 'SQL Console' },
]

export default function Sidebar({ activeView, onNavigate, onLogout }) {
  return (
    <aside className="fixed left-0 top-0 h-full flex flex-col p-stack-md gap-stack-sm z-40 bg-medical-white dark:bg-surface-container border-r border-border-subtle dark:border-outline-variant w-sidebar-width">
      <div className="mb-stack-lg px-2 mt-2">
        <h1 className="font-headline-sm text-headline-sm font-bold text-surgical-blue">MedVault Pro</h1>
        <p className="text-label-caps font-label-caps text-professional-slate uppercase tracking-wider mt-1">Clinical Intelligence</p>
      </div>
      
      <button 
        className="mb-4 flex items-center justify-center gap-2 bg-surgical-blue text-white py-3 px-4 rounded-lg font-semibold hover:opacity-90 transition-all shadow-md"
        onClick={() => onNavigate('upload')}
      >
        <span className="material-symbols-outlined">add</span>
        <span>New Upload</span>
      </button>

      <nav className="flex flex-col gap-1 flex-1">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          const activeClasses = "bg-surface-container-low dark:bg-secondary-container text-surgical-blue dark:text-on-secondary-container font-semibold translate-x-1 duration-150";
          const inactiveClasses = "text-professional-slate dark:text-on-surface-variant hover:bg-surface-bright dark:hover:bg-surface-variant transition-all";

          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex items-center justify-between px-4 py-3 rounded-lg ${isActive ? activeClasses : inactiveClasses}`}
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined">{item.icon}</span>
                <span className="text-label-caps font-label-caps">{item.label}</span>
              </div>
              {item.badge && (
                <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-surgical-blue' : 'bg-quarantine-amber'}`}></span>
              )}
            </button>
          )
        })}
      </nav>

      <div className="mt-auto border-t border-border-subtle pt-4 flex flex-col gap-1">
        <button className="flex items-center gap-3 px-4 py-2 text-professional-slate hover:bg-surface-bright rounded-lg transition-all">
          <span className="material-symbols-outlined">help</span>
          <span className="text-label-caps font-label-caps">Help Center</span>
        </button>
        <button 
          onClick={onLogout}
          className="flex items-center gap-3 px-4 py-2 text-error-crimson hover:bg-error-container rounded-lg transition-all"
        >
          <span className="material-symbols-outlined">logout</span>
          <span className="text-label-caps font-label-caps">Logout</span>
        </button>
      </div>
    </aside>
  )
}
