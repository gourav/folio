/**
 * Snaps a selection range to text-node boundaries.
 *
 * Browsers can report selections whose ends sit on element boundaries (select
 * all, triple click, dragging past a paragraph end). foliate encodes such a
 * point as the bare element path, so a whole-paragraph selection collapses to a
 * zero-width range that can neither be drawn nor compared. Text boundaries
 * always give a precise, drawable CFI.
 */
export function normalizeToText(range: Range): Range {
  const doc = range.startContainer.ownerDocument
  if (!doc) return range
  const root =
    range.commonAncestorContainer.nodeType === Node.TEXT_NODE
      ? range.commonAncestorContainer.parentNode!
      : range.commonAncestorContainer

  let first: Text | null = null
  let last: Text | null = null
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    // Skip indentation between elements and nodes outside the selection.
    if (!/\S/.test(node.data) || !range.intersectsNode(node)) continue
    first ??= node
    last = node
  }
  if (!first || !last) return range

  const normalized = doc.createRange()
  normalized.setStart(first, range.startContainer === first ? range.startOffset : 0)
  normalized.setEnd(last, range.endContainer === last ? range.endOffset : last.length)
  return normalized
}
