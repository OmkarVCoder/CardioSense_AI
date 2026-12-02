import React from 'react'

const ThemeContext = React.createContext(null)

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = React.useState(() => {
    try {
      const saved = localStorage.getItem('cardiosense-theme-v2')
      if (saved === 'light' || saved === 'dark') return saved
    } catch (e) { /* ignore */ }
    return 'dark'
  })

  React.useEffect(() => {
    if (theme === 'dark') document.documentElement.classList.add('dark')
    else document.documentElement.classList.remove('dark')
    try {
      localStorage.setItem('cardiosense-theme-v2', theme)
    } catch (e) { /* ignore */ }
  }, [theme])

  const setTheme = (t) => setThemeState(t)
  const toggleTheme = () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'))

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const ctx = React.useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}
