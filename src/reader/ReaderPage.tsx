import { Link, useParams } from 'react-router-dom'

/** Placeholder until the foliate-js reader is built (plan step 4). */
export function ReaderPage() {
  const { bookId } = useParams()
  return (
    <main className="page">
      <Link to="/">← Library</Link>
      <p>Reader for book {bookId} is not built yet.</p>
    </main>
  )
}
