import { useEffect, useState } from 'react'
import { Modal } from '../../../components/Modal'
import { useToast } from '../../../components/Toast'
import { useI18n } from '../../../lib/i18n'
import { canAssign, useAuth } from '../../auth/hooks/useAuth'
import type { Task, Team, User } from '../../../lib/types'
import { fetchTeams, fetchPeople } from '../../teams/api/teamsApi'
import { createTask, updateTask } from '../api/tasksApi'

interface Props {
  onClose: () => void
  onSaved: () => void
  task?: Task
}

export function TaskFormModal({ onClose, onSaved, task }: Props) {
  const { user } = useAuth()
  const { t } = useI18n()
  const toast = useToast()
  const [teams, setTeams] = useState<Team[]>([])
  const [people, setPeople] = useState<User[]>([])
  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [team, setTeam] = useState<number>(task?.team ?? 0)
  const [deadline, setDeadline] = useState(task?.deadline ? task.deadline.slice(0, 10) : '')
  const [assignees, setAssignees] = useState<number[]>(task?.assignees ?? [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    void fetchTeams().then((list) => {
      setTeams(list)
      if (!task && list.length) setTeam((cur) => cur || list[0].id)
    })
    void fetchPeople().then(setPeople)
  }, [task])

  const mayAssign = canAssign(user)
  const isMemberDraft = !task && user?.position === 'member'

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const payload: Record<string, unknown> = {
      title,
      description,
      team,
      deadline: deadline || null,
      ...(mayAssign ? { assignees } : {}),
    }
    try {
      if (task) await updateTask(task.id, payload)
      else await createTask(payload)
      toast(task ? t('saved') : t('created'))
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={task ? t('edit') + ' · ' + task.title : t('new_task')} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="field">
          <label>{t('title')}</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus placeholder="e.g. Review onboarding plan" />
        </div>
        <div className="field">
          <label>{t('description')}</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="grid2">
          <div className="field">
            <label>{t('team')}</label>
            <select value={team} onChange={(e) => setTeam(Number(e.target.value))} required>
              {teams.map((tm) => (
                <option key={tm.id} value={tm.id}>
                  {tm.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>{t('deadline')}</label>
            <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </div>
        </div>
        {mayAssign ? (
          <div className="field">
            <label>{t('assignees')}</label>
            <div className="chips">
              {people.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  className={`chip ${assignees.includes(p.id) ? 'on' : ''}`}
                  onClick={() =>
                    setAssignees((cur) => (cur.includes(p.id) ? cur.filter((x) => x !== p.id) : [...cur, p.id]))
                  }
                >
                  {p.full_name || p.username}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="muted" style={{ fontSize: 10.5, marginBottom: 10 }}>
            {isMemberDraft ? 'Your task will be sent to your Team Leader for approval.' : t('team_lead_note')}
          </div>
        )}
        {error && <div style={{ color: '#b5342b', fontSize: 11.5 }}>{error}</div>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            {t('cancel')}
          </button>
          <button className="btn" disabled={busy}>
            {busy ? t('loading') : task ? t('save') : t('create')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
