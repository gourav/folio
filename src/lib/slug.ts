const MAX_LENGTH = 80

/** "Fabulous Adventures: in Data Structures!" -> "fabulous-adventures-in-data-structures" */
export function slugify(title: string): string {
  const slug = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // accents
    .toLowerCase()
    .replace(/['’]/g, '') // "don't" -> "dont"
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (!slug) return 'book'
  if (slug.length <= MAX_LENGTH) return slug
  // Cut at a word boundary so the URL does not end mid-word.
  const cut = slug.slice(0, MAX_LENGTH)
  const boundary = cut.lastIndexOf('-')
  return boundary > MAX_LENGTH / 2 ? cut.slice(0, boundary) : cut.replace(/-+$/, '')
}

/** `base`, or `base-2`, `base-3`... for the first one not in `taken`. */
export function uniqueSlug(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base
  let n = 2
  while (taken.has(`${base}-${n}`)) n++
  return `${base}-${n}`
}
