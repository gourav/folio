import { useEffect } from 'react'

const APP_NAME = 'Folio'

/**
 * Sets the browser tab / history title, e.g. "Trias Algorithmica · Folio", and
 * restores the plain app name when the page goes away. Pass `undefined` while the
 * name is still loading to keep the app name.
 */
export function useDocumentTitle(name?: string) {
  useEffect(() => {
    document.title = name ? `${name} · ${APP_NAME}` : APP_NAME
    return () => {
      document.title = APP_NAME
    }
  }, [name])
}
