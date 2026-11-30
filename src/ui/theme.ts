export type Theme = 'light' | 'dark'

const KEY = 'folio-theme'

/** The reader's explicit choice, or undefined to follow the OS. */
export function storedTheme(): Theme | undefined {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : undefined
  } catch {
    return undefined
  }
}

/** The theme on screen right now, whether chosen or inherited from the OS. */
export function activeTheme(): Theme {
  return storedTheme() ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
}

export function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // Private mode: the choice just lasts for this visit.
  }
}
