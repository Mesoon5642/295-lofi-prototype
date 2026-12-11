function parse(iso) {
  if (!iso) return null
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? null : date
}

// "Nov 12, 2026, 10:00 AM"
export function formatDate(iso) {
  const date = parse(iso)
  return date ? date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'unknown date'
}

// "Nov 12, 2026"
export function formatDay(iso) {
  const date = parse(iso)
  return date ? date.toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'unknown date'
}

// "Nov 12"
export function formatShortDay(iso) {
  const date = parse(iso)
  return date ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'unknown date'
}
