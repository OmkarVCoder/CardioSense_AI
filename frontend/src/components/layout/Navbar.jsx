import React from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Activity,
  BarChart3,
  BrainCircuit,
  History,
  Heart,
  HeartPulse,
  Sun,
  Moon,
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/analyze', label: 'Analyze', icon: Activity },
  { to: '/heart-explorer', label: '3D Heart', icon: Heart },
  { to: '/simulator', label: 'Simulator', icon: HeartPulse },
  { to: '/history', label: 'History', icon: History },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/model', label: 'Model', icon: BrainCircuit },
]

function Navbar() {
  const { theme, toggleTheme } = useTheme()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [scrolled, setScrolled] = React.useState(false)
  const [logoOk, setLogoOk] = React.useState(true)

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  React.useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  return (
    <header
      className={`fixed top-0 z-40 w-full transition-all duration-300 ${
        scrolled
          ? 'glass border-b border-slate-200/70 shadow-soft dark:border-cyan-500/15'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex min-w-0 items-center gap-2.5" aria-label="CardioSense AI — home">
          {logoOk ? (
            <img
              src="/cardiosense-ai-logo.png"
              alt="CardioSense AI — Smarter ECG Analysis"
              className="h-9 w-auto max-w-[150px] rounded-lg object-contain sm:h-10 sm:max-w-[210px]"
              onError={() => setLogoOk(false)}
            />
          ) : (
            <>
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary-600 via-teal-500 to-aqua-400 text-white shadow-glow">
                <HeartPulse className="h-5 w-5" />
                <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-pulse-500 ring-2 ring-white dark:ring-surface-dark" />
              </span>
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                CardioSense <span className="bg-gradient-to-r from-primary-600 to-teal-500 bg-clip-text text-transparent dark:from-aqua-300 dark:to-teal-300">AI</span>
              </span>
            </>
          )}
        </Link>

        <div className="hidden items-center gap-1 rounded-2xl border border-slate-200/70 bg-white/60 p-1 backdrop-blur-md md:flex dark:border-cyan-500/15 dark:bg-slate-900/60">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-primary-500/15 to-teal-500/15 text-primary-700 ring-1 ring-primary-500/25 dark:from-aqua-500/20 dark:to-teal-500/15 dark:text-aqua-300 dark:ring-aqua-400/30'
                    : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white'
                }`
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white/80 text-slate-600 transition-colors hover:border-primary-400 hover:text-primary-600 dark:border-cyan-500/20 dark:bg-slate-900/80 dark:text-aqua-300 dark:hover:border-aqua-400/50"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Link to="/analyze" className="btn-primary hidden sm:inline-flex">
            <Activity className="h-4 w-4" />
            Analyze ECG
          </Link>
          <button
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 text-slate-600 hover:bg-slate-100 md:hidden dark:border-cyan-500/20 dark:text-slate-300 dark:hover:bg-slate-800"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {mobileOpen ? (
                <path strokeLinecap="round" d="M6 6l12 12M6 18L18 6" />
              ) : (
                <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div className="glass border-t border-slate-200/70 px-4 pb-4 md:hidden dark:border-cyan-500/15">
          <div className="grid grid-cols-2 gap-2 pt-3">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'bg-primary-500/15 text-primary-700 ring-1 ring-primary-500/25 dark:bg-aqua-500/15 dark:text-aqua-300 dark:ring-aqua-400/30'
                      : 'text-slate-600 dark:text-slate-300'
                  }`
                }
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </header>
  )
}

export default Navbar
