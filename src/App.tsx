import { Route, Routes } from 'react-router-dom'
import { Library } from './library/Library'
import { QuotesPage } from './quotes/QuotesPage'
import { ReaderPage } from './reader/ReaderPage'
import { VersionBadge } from './ui/VersionBadge'

export function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Library />} />
        <Route path="/quotes" element={<QuotesPage />} />
        <Route path="/read/:slug" element={<ReaderPage />} />
      </Routes>
      <VersionBadge />
    </>
  )
}
