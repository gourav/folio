import { useState } from 'react'
import { Moon, Sun } from './icons'
import { activeTheme, setTheme, type Theme } from './theme'

export function ThemeToggle() {
  const [theme, setCurrent] = useState<Theme>(activeTheme)
  const next: Theme = theme === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      className="icon-action"
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
      onClick={() => {
        setTheme(next)
        setCurrent(next)
      }}
    >
      {theme === 'dark' ? <Sun width={20} height={20} /> : <Moon width={20} height={20} />}
    </button>
  )
}
