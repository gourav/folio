import { Route, Routes } from 'react-router-dom'
import { Library } from './library/Library'
import { ReaderPage } from './reader/ReaderPage'

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Library />} />
      <Route path="/read/:bookId" element={<ReaderPage />} />
    </Routes>
  )
}
