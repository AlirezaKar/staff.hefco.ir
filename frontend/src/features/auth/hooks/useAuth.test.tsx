import { describe, expect, it } from 'vitest'
import { canAssign, canManageTeams, isHigherUp } from './useAuth'
import type { User } from '../../../lib/types'

const user = (position: User['position'], is_superuser = false): User => ({
  id: 1, username: 'x', email: '', first_name: '', last_name: '', full_name: 'X', initials: 'X', position, is_superuser,
})

describe('position hierarchy helpers', () => {
  it('only leaders and the CEO can assign task assignees (D5)', () => {
    expect(canAssign(user('member'))).toBe(false)
    expect(canAssign(user('hr'))).toBe(false)
    expect(canAssign(user('leader'))).toBe(true)
    expect(canAssign(user('ceo'))).toBe(true)
    expect(canAssign(null)).toBe(false)
  })
  it('HR and CEO manage teams; members do not', () => {
    expect(canManageTeams(user('leader'))).toBe(false)
    expect(canManageTeams(user('hr'))).toBe(true)
    expect(canManageTeams(user('ceo'))).toBe(true)
  })
  it('HR counts as higher-up but never implies private task access', () => {
    expect(isHigherUp(user('hr'))).toBe(true)
    expect(isHigherUp(user('member'))).toBe(false)
  })
})
