import React, { useState, useEffect } from 'react'
import Sidebar from './components/layout/Sidebar'
import Topbar from './components/layout/Topbar'
import Dashboard from './components/dashboard/Dashboard'
import UploadView from './components/upload/UploadView'
import DataBrowser from './components/browser/DataBrowser'
import QuarantineView from './components/quarantine/QuarantineView'
import AnalyticsView from './components/analytics/AnalyticsView'
import Login from './components/auth/Login'
import { api } from './utils/api'

const VIEWS = {
  dashboard: Dashboard,
  upload: UploadView,
  browser: DataBrowser,
  quarantine: QuarantineView,
  analytics: AnalyticsView,
}

export default function App() {
  const [authenticated, setAuthenticated] = useState(false)
  const [user, setUser] = useState(null)
  const [activeView, setActiveView] = useState('dashboard')

  // Check authentication status on launch
  useEffect(() => {
    const isAuth = api.isAuthenticated()
    if (isAuth) {
      const userInfo = api.getUserInfo()
      setUser(userInfo)
      setAuthenticated(true)
    }
  }, [])

  const handleLoginSuccess = (data) => {
    setUser({
      role: data.role,
      name: data.name,
      email: data.email
    })
    setAuthenticated(true)
    setActiveView('dashboard')
  }

  const handleLogout = () => {
    api.logout()
    setUser(null)
    setAuthenticated(false)
  }

  if (!authenticated) {
    return <Login onLoginSuccess={handleLoginSuccess} />
  }

  const ActiveComponent = VIEWS[activeView] || Dashboard

  return (
    <div className="min-h-screen bg-background font-body-md text-on-surface flex">
      <Sidebar 
        activeView={activeView} 
        onNavigate={setActiveView} 
        userRole={user?.role} 
        onLogout={handleLogout}
      />
      <main className="ml-sidebar-width flex-1 min-h-screen p-margin-desktop bg-background flex flex-col">
        <Topbar 
          activeView={activeView} 
          user={user} 
        />
        <div className="flex-1 mt-stack-lg">
          {/* Backend enforces RBAC now, so frontend can just render it */}
          <ActiveComponent userRole={user?.role} />
        </div>
      </main>
    </div>
  )
}
