import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState, type DragEvent } from 'react'
import { Link } from 'react-router-dom'
import { BookRepository } from '../db/repositories'
import { importEpub, ImportError } from '../lib/importBook'
import { BookCover } from './BookCover'

const books = new BookRepository()

export function Library() {
  const list = useLiveQuery(() => books.list())
  const [messages, setMessages] = useState<string[]>([])
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  async function upload(files: FileList | File[]) {
    const notes: string[] = []
    for (const file of Array.from(files)) {
      try {
        const { book, duplicate } = await importEpub(file, books)
        if (duplicate) notes.push(`"${book.title}" is already in your library.`)
      } catch (error) {
        notes.push(
          error instanceof ImportError ? error.message : `Could not import ${file.name}.`,
        )
      }
    }
    setMessages(notes)
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    void upload(event.dataTransfer.files)
  }

  return (
    <main
      className={`page${dragging ? ' page--dragging' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <header className="library-header">
        <h1>Library</h1>
        <button type="button" onClick={() => input.current?.click()}>
          Upload EPUB
        </button>
        <input
          ref={input}
          type="file"
          accept=".epub,application/epub+zip"
          multiple
          hidden
          data-testid="upload-input"
          onChange={(e) => {
            if (e.target.files) void upload(e.target.files)
            e.target.value = ''
          }}
        />
      </header>

      {messages.length > 0 && (
        <ul className="messages" role="alert">
          {messages.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}

      {list?.length === 0 && (
        <p className="empty">Drop an .epub here or use Upload EPUB to add your first book.</p>
      )}

      <ul className="grid">
        {list?.map((book) => (
          <li key={book.id} className="card">
            <Link to={`/read/${book.id}`} className="card__link">
              <BookCover cover={book.cover} title={book.title} />
              <strong className="card__title">{book.title}</strong>
              <span className="card__author">{book.author}</span>
            </Link>
            <progress value={book.fraction} max={1} aria-label="Reading progress" />
            <div className="card__footer">
              <span>
                {book.finishedAt !== undefined
                  ? 'Finished'
                  : `${Math.round(book.fraction * 100)}%`}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (confirm(`Delete "${book.title}" and its highlights?`)) {
                    void books.remove(book.id)
                  }
                }}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </main>
  )
}
