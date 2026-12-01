export type Position = 'member' | 'leader' | 'hr' | 'ceo'
export type TaskStatus = 'pending_approval' | 'active' | 'on_hold' | 'canceled' | 'completed'

export interface User {
  id: number
  username: string
  email: string
  first_name: string
  last_name: string
  full_name: string
  initials: string
  position: Position
  phone?: string
  profile_picture?: string | null
  manager?: number | null
  is_superuser?: boolean
  date_joined?: string
  social_links?: SocialLink[]
}

export interface Membership {
  id: number
  user: number
  team: number
  role: Position
  full_name: string
  joined_at: string
  left_at: string | null
  is_active: boolean
  duration_days: number
}

export interface Team {
  id: number
  name: string
  description: string
  lead: number | null
  created_by: number | null
  is_archived: boolean
  created_at: string
  member_count: number
  memberships: Membership[]
}

export interface Task {
  id: number
  title: string
  description: string
  team: number
  team_name: string
  creator: number
  creator_name: string
  assignees: number[]
  assignee_names: string[]
  status: TaskStatus
  is_draft: boolean
  opened_at: string
  deadline: string | null
  attachments: string | null
  report_text: string
  version: number
  rejection_reason: string
  approved_by: number | null
  working_days: number
  updated_at: string
  _redacted?: boolean
}

export interface TaskEvent {
  id: number
  task: number
  version: number
  actor: number
  actor_name: string
  change_type: string
  changes: Record<string, unknown>
  created_at: string
}

export interface ChatRoom {
  id: number
  team: number
  team_name: string
  kind: 'group' | 'channel'
  name: string
  admins: number[]
  message_count: number
  is_archived: boolean
  permissions: Record<string, boolean>
  created_at: string
  last_message_body?: string
  last_message_author?: string
  last_message_at?: string | null
}

export interface SocialLink {
  id: number
  platform: string
  label: string
  url: string
  sort_order: number
}

export interface CompanyInfo {
  id: number
  name: string
  email: string
  phone: string
  address: string
  website: string
  working_hours: string
  updated_at: string
}

export interface ChatMessage {
  id: number
  room: number
  author: number
  author_name: string
  body: string
  mentions: number[]
  is_edited: boolean
  edited_at: string | null
  created_at: string
}

export interface Meeting {
  id: number
  title: string
  team: number | null
  organizer: number
  invitees: number[]
  scheduled_at: string | null
  duration_minutes: number
  jitsi_room: string
  is_instant: boolean
  created_at: string
}

export interface Notification {
  id: number
  kind: string
  title: string
  body: string
  link: string
  is_read: boolean
  is_urgent: boolean
  created_at: string
}

export interface Preferences {
  id: number
  in_app: boolean
  email_digest: boolean
  mentions: boolean
  minor_edits: boolean
  digest_cadence: 'off' | 'daily' | 'weekly'
}

export interface Analytics {
  completion_trend: { month: string; completed: number }[]
  workload_by_team: { team: string; tasks: number; completed: number }[]
  total_tasks: number
  completed_tasks: number
  completion_rate: number
  pending_approvals: number
  active_tasks: number
}
