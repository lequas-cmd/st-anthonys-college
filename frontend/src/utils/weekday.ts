const SHORT_DAYS_1_BASED = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
const SHORT_DAYS_0_BASED = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

/**
 * Normalizes a weekday value (DB 1..7 where 1=Monday..7=Sunday, 0=Sunday,
 * numeric string, or day name) to a 3-letter capitalized day string (e.g. 'Mon').
 */
export function normalizeWeekday(value: unknown): string {
  if (typeof value === 'number' && Number.isInteger(value)) {
    if (value >= 1 && value <= 7) return SHORT_DAYS_1_BASED[value - 1]
    if (value === 0) return 'Sun'
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (/^\d+$/.test(trimmed)) {
      const n = Number(trimmed)
      if (n >= 1 && n <= 7) return SHORT_DAYS_1_BASED[n - 1]
      if (n === 0) return 'Sun'
    }
    if (!trimmed) return ''
    const prefix = trimmed.slice(0, 3).toLowerCase()
    const match = SHORT_DAYS_1_BASED.find((d) => d.toLowerCase() === prefix)
    return match ?? trimmed.slice(0, 3)
  }
  return ''
}

/**
 * Checks whether a weekday value matches a target day label (e.g. 'Mon' or 'Monday').
 */
export function matchesWeekday(value: unknown, targetDay: string): boolean {
  const normalized = normalizeWeekday(value)
  const targetPrefix = targetDay.trim().slice(0, 3).toLowerCase()
  return Boolean(normalized && targetPrefix) && normalized.toLowerCase().startsWith(targetPrefix)
}

/**
 * Converts a weekday value to the DB 1..7 convention (1=Monday .. 7=Sunday).
 */
export function weekdayToNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value)) {
    if (value >= 1 && value <= 7) return value
    if (value === 0) return 7
    return null
  }
  const normalized = normalizeWeekday(value)
  const idx = SHORT_DAYS_1_BASED.indexOf(normalized as (typeof SHORT_DAYS_1_BASED)[number])
  return idx >= 0 ? idx + 1 : null
}

/**
 * Returns the 3-letter short name for today (e.g. 'Mon').
 */
export function getTodayShortName(): string {
  return SHORT_DAYS_0_BASED[new Date().getDay()]
}
