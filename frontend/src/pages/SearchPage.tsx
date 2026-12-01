import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { globalSearch } from '../features/directory/api/directoryApi'
import { StatusPill } from '../components/StatusPill'
import type { Task, Team, User } from '../lib/types'
import { Avatar } from '../components/Avatar'
import { useI18n } from '../lib/i18n'

export default function SearchPage() {
  const [params] = useSearchParams()
  const q = params.get('q') || ''
  const { t } = useI18n()
  const [data, setData] = useState<{ tasks: Task[]; people: User[]; teams: Team[] }>({ tasks: [], people: [], teams: [] })

  useEffect(() => {
    if (!q) return
    void globalSearch(q).then(setData).catch(() => undefined)
  }, [q])

  return (
    <>
      <PageHeader eyebrow={t('search_eyebrow')} title={`“${q}”`} sub={t('search_results_summary').replace('{count}', String(data.tasks.length + data.people.length + data.teams.length))} />
      <div className="grid2" style={{ alignItems: 'start' }}>
        <section className="card">
          <div className="cardtop">
            <h2>{t('all_tasks')}</h2>
            <span className="muted">{data.tasks.length}</span>
          </div>
          {data.tasks.map((task) => (
            <Link to={`/tasks/${task.id}`} key={task.id} style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="row" style={{ gridTemplateColumns: '1fr 76px' }}>
                <span>
                  <b>{task.title}</b>
                  <small>{task.team_name}</small>
                </span>
                <StatusPill status={task.status} />
              </div>
            </Link>
          ))}
          {data.tasks.length === 0 && <div className="empty">{t('no_data')}</div>}
        </section>
        <div className="stack">
          <section className="card">
            <div className="cardtop">
              <h2>{t('people')}</h2>
              <span className="muted">{data.people.length}</span>
            </div>
            {data.people.map((p) => (
              <div className="row" key={p.id} style={{ gridTemplateColumns: '1fr 90px' }}>
                <span className="person">
                  <Avatar name={p.full_name} initials={p.initials} src={p.profile_picture} />
                  <span>
                    <b>{p.full_name}</b>
                    <small>{p.email}</small>
                  </span>
                </span>
                <span className="muted">{p.position === 'ceo' ? t('role_ceo') : p.position === 'hr' ? t('role_hr') : p.position === 'leader' ? t('role_leader') : t('role_member')}</span>
              </div>
            ))}
            {data.people.length === 0 && <div className="empty">{t('no_data')}</div>}
          </section>
          <section className="card">
            <div className="cardtop">
              <h2>{t('people')}</h2>
              <span className="muted">{data.teams.length}</span>
            </div>
            {data.teams.map((tm) => (
              <div className="row" key={tm.id} style={{ gridTemplateColumns: '1fr 70px' }}>
                <span>
                  <b>{tm.name}</b>
                  <small>{tm.description}</small>
                </span>
                <span className="muted">{t('member_count_label').replace('{count}', String(tm.member_count))}</span>
              </div>
            ))}
            {data.teams.length === 0 && <div className="empty">{t('no_data')}</div>}
          </section>
        </div>
      </div>
    </>
  )
}
