import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { useTasks } from '../features/tasks/hooks/useTasks'
import { TaskBoard } from '../features/tasks/components/TaskBoard'
import { TaskDetail } from '../features/tasks/components/TaskDetail'
import { TaskFormModal } from '../features/tasks/components/TaskFormModal'
import { fetchTeams, fetchPeople } from '../features/teams/api/teamsApi'
import { useI18n } from '../lib/i18n'
import { useAuth } from '../features/auth/hooks/useAuth'
import type { Task, Team, User } from '../lib/types'

export default function TasksPage() {
  const { t, lang } = useI18n()
  const navigate = useNavigate()
  const { taskId } = useParams()
  const { user } = useAuth()
  const [scope, setScope] = useState<'mine' | 'all'>('all')
  const [teamFilter, setTeamFilter] = useState<number | 0>(0)
  const [showForm, setShowForm] = useState(false)
  const [teams, setTeams] = useState<Team[]>([])
  const [people, setPeople] = useState<User[]>([])
  const { tasks, reload } = useTasks()

  useEffect(() => {
    void fetchTeams().then(setTeams).catch(() => undefined)
    void fetchPeople().then(setPeople).catch(() => undefined)
  }, [])

  const visible = useMemo(() => {
    let list = tasks
    if (scope === 'mine') {
      list = list.filter((x) => x.assignees.includes(user?.id ?? 0) || x.creator === user?.id)
    }
    if (teamFilter) list = list.filter((x) => x.team === teamFilter)
    return list
  }, [tasks, scope, teamFilter, user?.id])

  const selected: Task | undefined = taskId ? tasks.find((x) => x.id === Number(taskId)) : undefined
  const selectedTeam = teams.find((tm) => tm.id === selected?.team)

  return (
    <>
      <PageHeader
        eyebrow="People operations"
        title={t('all_tasks')}
        sub={t('task_sub')}
        action={
          <button className="btn" onClick={() => setShowForm(true)}>
            <i>+</i>
            {t('create_task').replace('+ ', '')}
          </button>
        }
      />
      <div className="toolbar">
        <button className={`filter ${scope === 'mine' ? 'on' : ''}`} onClick={() => setScope('mine')}>
          {t('my_tasks')}
        </button>
        <button className={`filter ${scope === 'all' ? 'on' : ''}`} onClick={() => setScope('all')}>
          {t('all')}
        </button>
        <select className="filter" value={teamFilter} onChange={(e) => setTeamFilter(Number(e.target.value))}>
          <option value={0}>{t('all_teams')}</option>
          {teams.map((tm) => (
            <option key={tm.id} value={tm.id}>
              {tm.name}
            </option>
          ))}
        </select>
        <span className="muted" style={{ marginInlineStart: 'auto', alignSelf: 'center' }}>
          {visible.length} tasks
        </span>
      </div>

      {selected ? (
        <>
          <button className="filter" style={{ marginBottom: 12 }} onClick={() => navigate('/tasks')}>
            ← {t('board')}
          </button>
          <TaskDetail
            task={selected}
            teamLeadId={selectedTeam?.lead}
            people={people}
            onChanged={() => void reload()}
            onDeleted={() => {
              void reload()
              navigate('/tasks')
            }}
          />
        </>
      ) : (
        <TaskBoard tasks={visible} onSelect={(task) => navigate(`/tasks/${task.id}`)} lang={lang} />
      )}

      {showForm && (
        <TaskFormModal
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false)
            void reload()
          }}
        />
      )}
    </>
  )
}
