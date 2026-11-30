import { useEffect, useState } from 'react'

interface Props {
  cover?: Blob
  title: string
}

export function BookCover({ cover, title }: Props) {
  const [url, setUrl] = useState<string>()

  useEffect(() => {
    if (!cover) return
    const objectUrl = URL.createObjectURL(cover)
    // Object URLs are an external resource: create in the effect, revoke in cleanup.
    // oxlint-disable-next-line react/set-state-in-effect
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [cover])

  if (!cover || !url) {
    return (
      <div className="cover cover--placeholder" aria-hidden="true">
        {title}
      </div>
    )
  }
  return <img className="cover" src={url} alt={`Cover of ${title}`} />
}
