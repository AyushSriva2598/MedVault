import React, { useState } from 'react'
import { api } from '../../utils/api'

export default function Login({ onLoginSuccess }) {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('adminsecretpassword2026')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const data = await api.login(username, password)
      onLoginSuccess(data)
    } catch (err) {
      setError(err.message || 'Authentication engine failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-margin-mobile md:p-margin-desktop font-body-md text-body-md text-on-background selection:bg-surgical-blue selection:text-medical-white relative overflow-hidden bg-background" style={{ backgroundImage: "radial-gradient(circle at 2px 2px, #E2E8F0 1px, transparent 0)", backgroundSize: "48px 48px" }}>
      {/* Atmospheric Background Decoration */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-0 right-0 w-1/3 h-1/3 bg-surgical-blue rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2 opacity-[0.03] mask-image:linear-gradient(to_bottom,rgba(0,0,0,1),rgba(0,0,0,0))" style={{ WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,1), rgba(0,0,0,0))" }}></div>
        <div className="absolute bottom-0 left-0 w-1/4 h-1/4 bg-professional-slate rounded-full blur-[100px] translate-y-1/2 -translate-x-1/2 opacity-[0.03]" style={{ WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,1), rgba(0,0,0,0))" }}></div>
        <div className="absolute inset-0 opacity-[0.02] mix-blend-multiply" style={{ backgroundImage: "url('https://www.transparenttextures.com/patterns/graphy.png')" }}></div>
      </div>

      {/* Main Authentication Container */}
      <main className="relative z-10 w-full max-w-[440px] animate-fade-in duration-700">
        
        {/* Institution Branding Area */}
        <div className="flex flex-col items-center mb-stack-lg space-y-stack-sm">
          <span className="material-symbols-outlined text-[64px] text-surgical-blue mb-2">medical_services</span>
          <div className="text-center">
            <h1 className="font-headline-md text-headline-md text-primary tracking-tight">Clinical Intelligence</h1>
            <p className="font-label-caps text-label-caps text-professional-slate uppercase tracking-widest mt-1">Data Sovereignty & Security</p>
          </div>
        </div>

        {/* Login Card */}
        <div className="bg-medical-white border border-border-subtle rounded-lg p-stack-lg overflow-hidden relative shadow-[0_4px_12px_rgba(15,23,42,0.05)]">
          {/* Subtle Border Top Accent */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-surgical-blue"></div>
          
          {error && (
            <div className="mb-4 p-3 bg-error-container text-error rounded border border-error/20 flex gap-2 text-body-sm font-semibold">
              <span className="material-symbols-outlined !text-[18px]">error</span>
              <span>{error}</span>
            </div>
          )}

          <form className="space-y-stack-md" onSubmit={handleLogin}>
            {/* System Identifier Field */}
            <div className="space-y-2">
              <label className="font-label-caps text-label-caps text-professional-slate flex items-center gap-2" htmlFor="system-id">
                <span className="material-symbols-outlined !text-[14px]">shield_person</span>
                SYSTEMS IDENTIFIER
              </label>
              <div className="relative group">
                <input 
                  type="text" 
                  id="system-id" 
                  className="w-full h-12 px-stack-md bg-surface-container-lowest border border-border-subtle rounded text-body-md font-body-md focus:outline-none focus:ring-2 focus:ring-surgical-blue focus:border-surgical-blue transition-all placeholder:text-outline-variant" 
                  placeholder="Enter username (admin / analyst)" 
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required 
                />
              </div>
            </div>

            {/* Access Key Field */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="font-label-caps text-label-caps text-professional-slate flex items-center gap-2" htmlFor="access-key">
                  <span className="material-symbols-outlined !text-[14px]">key</span>
                  ACCESS KEY
                </label>
                <button type="button" className="font-label-caps text-label-caps text-surgical-blue hover:underline">RECOVER</button>
              </div>
              <div className="relative group">
                <input 
                  type={showPassword ? 'text' : 'password'} 
                  id="access-key" 
                  className="w-full h-12 px-stack-md bg-surface-container-lowest border border-border-subtle rounded text-body-md font-body-md focus:outline-none focus:ring-2 focus:ring-surgical-blue focus:border-surgical-blue transition-all placeholder:text-outline-variant" 
                  placeholder="••••••••••••" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required 
                />
                <button 
                  type="button" 
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-professional-slate hover:text-surgical-blue transition-colors" 
                  onClick={() => setShowPassword(!showPassword)}
                >
                  <span className="material-symbols-outlined !text-[20px]">{showPassword ? 'visibility_off' : 'visibility'}</span>
                </button>
              </div>
            </div>

            {/* Compliance Checkbox */}
            <div className="flex items-start gap-3 py-2">
              <div className="flex items-center h-5">
                <input id="terms" type="checkbox" required className="w-4 h-4 text-surgical-blue border-border-subtle rounded focus:ring-surgical-blue focus:ring-offset-0" />
              </div>
              <label htmlFor="terms" className="font-body-sm text-body-sm text-on-surface-variant leading-tight cursor-pointer select-none">
                I acknowledge this system is for authorized clinical use only and all sessions are audited.
              </label>
            </div>

            {/* Primary Action */}
            <button 
              type="submit" 
              className={`w-full h-12 ${loading ? 'bg-emerald-600' : 'bg-surgical-blue'} text-medical-white font-headline-sm text-[16px] rounded hover:bg-opacity-90 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-70 disabled:cursor-not-allowed`} 
              disabled={loading}
            >
              {loading ? (
                <>
                  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Verifying Identity...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined !text-[20px]">lock_open</span>
                  Authenticate
                </>
              )}
            </button>
          </form>

          {/* Showcase Credentials for easy access */}
          <div className="mt-6 pt-4 border-t border-border-subtle">
            <p className="font-label-caps text-label-caps text-professional-slate mb-2">Showcase Credentials (Instant Access)</p>
            <div className="grid grid-cols-1 gap-2 text-body-sm">
               <div className="flex items-center justify-between bg-surface-container-low p-2 rounded">
                 <span className="font-label-caps text-label-caps bg-primary-fixed text-on-primary-fixed px-2 py-0.5 rounded">Admin</span>
                 <span className="font-data-mono text-professional-slate text-xs">admin / adminsecretpassword2026</span>
               </div>
               <div className="flex items-center justify-between bg-surface-container-low p-2 rounded">
                 <span className="font-label-caps text-label-caps bg-tertiary-fixed text-on-tertiary-fixed px-2 py-0.5 rounded">Analyst</span>
                 <span className="font-data-mono text-professional-slate text-xs">analyst / analystsecretpassword2026</span>
               </div>
               <div className="flex items-center justify-between bg-surface-container-low p-2 rounded">
                 <span className="font-label-caps text-label-caps bg-secondary-container text-on-secondary-container px-2 py-0.5 rounded">Doctor</span>
                 <span className="font-data-mono text-professional-slate text-xs">doctor / doctorsecretpassword2026</span>
               </div>
            </div>
          </div>

          {/* Metadata/Version Footer */}
          <div className="mt-stack-lg pt-stack-md border-t border-border-subtle flex justify-between items-center">
            <div className="flex items-center gap-2 text-professional-slate">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="font-label-caps text-label-caps">SYSTEM OPERATIONAL</span>
            </div>
            <span className="font-data-mono text-data-mono text-outline-variant">v2.4.0-SECURE</span>
          </div>
        </div>

        {/* Footer Links */}
        <footer className="mt-stack-md flex justify-center gap-gutter text-professional-slate font-label-caps text-label-caps uppercase tracking-wider">
          <a href="#" className="hover:text-surgical-blue transition-colors">Infrastructure Status</a>
          <span className="opacity-20">•</span>
          <a href="#" className="hover:text-surgical-blue transition-colors">Institutional Privacy</a>
          <span className="opacity-20">•</span>
          <a href="#" className="hover:text-surgical-blue transition-colors">Help Desk</a>
        </footer>

      </main>

      {/* Support Floating Action */}
      <div className="fixed bottom-margin-desktop right-margin-desktop hidden md:block z-20">
        <button className="flex items-center gap-2 px-4 py-2 bg-medical-white border border-border-subtle rounded-full text-professional-slate hover:text-surgical-blue transition-all shadow-sm">
          <span className="material-symbols-outlined !text-[18px]">support_agent</span>
          <span className="font-label-caps text-label-caps">Institutional Support</span>
        </button>
      </div>
    </div>
  )
}
