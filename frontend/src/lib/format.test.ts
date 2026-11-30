import { describe, expect, it } from 'vitest'
import { STATUS_TONE, fmtDate } from './format'

describe('format helpers', () => {
  it('renders an em dash for missing dates', () => {
    expect(fmtDate(null)).toBe('—')
    expect(fmtDate('not-a-date')).toBe('—')
  })
  it('maps all five task statuses to a tone', () => {
    expect(Object.keys(STATUS_TONE)).toHaveLength(5)
    expect(STATUS_TONE.pending_approval).toBe('review')
    expect(STATUS_TONE.completed).toBe('done')
  })
})
