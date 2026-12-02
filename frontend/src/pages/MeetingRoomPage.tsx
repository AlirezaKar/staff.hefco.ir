import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { joinMeeting } from '../features/meetings/api/meetingsApi'
import { useToast } from '../components/Toast'
import { useI18n } from '../lib/i18n'
import { useAuth } from '../features/auth/hooks/useAuth'

interface JitsiApi {
  dispose: () => void
}
declare global {
  interface Window {
    JitsiMeetExternalAPI?: new (domain: string, options: Record<string, unknown>) => JitsiApi
  }
}

const JITSI_DOMAIN = (import.meta.env.VITE_JITSI_DOMAIN as string) || 'meet.jit.si'
let jitsiApiLoadPromise: Promise<void> | null = null

function loadJitsiApi() {
  if (window.JitsiMeetExternalAPI) return Promise.resolve()
  if (jitsiApiLoadPromise) return jitsiApiLoadPromise

  jitsiApiLoadPromise = new Promise<void>((resolve, reject) => {
    let script = document.getElementById('jitsi-external-api') as HTMLScriptElement | null
    const alreadyAdded = !!script
    if (!script) {
      script = document.createElement('script')
      script.id = 'jitsi-external-api'
      script.src = `https://${JITSI_DOMAIN}/external_api.js`
      script.async = true
    }

    const onLoad = () => {
      if (window.JitsiMeetExternalAPI) resolve()
      else reject(new Error('Jitsi API did not initialize'))
    }
    const onError = () => reject(new Error('Jitsi API could not be loaded'))
    script.addEventListener('load', onLoad, { once: true })
    script.addEventListener('error', onError, { once: true })
    if (!alreadyAdded) document.body.appendChild(script)
    // The script can finish loading between the first check and listener registration.
    if (window.JitsiMeetExternalAPI) resolve()
  }).catch((error: unknown) => {
    jitsiApiLoadPromise = null
    document.getElementById('jitsi-external-api')?.remove()
    throw error
  })

  return jitsiApiLoadPromise
}

export default function MeetingRoomPage() {
  const { meetingId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { t } = useI18n()
  const { user } = useAuth()
  const tRef = useRef(t)
  tRef.current = t
  const [info, setInfo] = useState<{ room: string; url: string; token: string; title: string } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const apiRef = useRef<JitsiApi | null>(null)

  useEffect(() => {
    if (!meetingId) return
    let active = true
    setInfo(null)
    void joinMeeting(Number(meetingId))
      .then((meeting) => { if (active) setInfo(meeting) })
      .catch((error) => { if (active) toast(error instanceof Error ? error.message : tRef.current('could_not_join')) })
    return () => { active = false }
  }, [meetingId, toast])

  // Load the external Jitsi Meet API once and keep exactly one embed in this room.
  useEffect(() => {
    if (!info) return
    let cancelled = false
    void loadJitsiApi()
      .then(() => {
        if (cancelled || apiRef.current || !containerRef.current || !window.JitsiMeetExternalAPI) return
        const container = containerRef.current
        container.replaceChildren()
        const api = new window.JitsiMeetExternalAPI(JITSI_DOMAIN, {
          roomName: info.room,
          parentNode: container,
          jwt: info.token.startsWith('demo-token') ? undefined : info.token,
          width: '100%',
          height: '100%',
          userInfo: { displayName: user?.full_name || user?.username || '' },
          configOverwrite: { prejoinPageEnabled: false, startWithAudioMuted: true },
          interfaceConfigOverwrite: { SHOW_JITSI_WATERMARK: false },
        })
        if (cancelled) api.dispose()
        else apiRef.current = api
      })
      .catch(() => { if (!cancelled) toast(tRef.current('jitsi_load_error')) })

    return () => {
      cancelled = true
      const api = apiRef.current
      apiRef.current = null
      try {
        api?.dispose()
      } catch {
        /* ignore */
      }
      containerRef.current?.replaceChildren()
    }
  }, [info, toast, user?.full_name, user?.username])

  return (
    <>
      <section className="head">
        <div>
          <div className="eyebrow">{t('jitsi_meeting')}</div>
          <h1>{info?.title || t('meeting_room')}</h1>
          <p className="sub">{t('secure_video_room')} · {info?.room || '…'}</p>
        </div>
        <button className="btn ghost" onClick={() => navigate('/meetings')}>
          ← {t('meetings')}
        </button>
      </section>
      <div ref={containerRef} className="jitsi-frame" />
      <p className="muted" style={{ fontSize: 11 }}>
        {t('jitsi_fallback_prefix')}{' '}
        <a href={info?.url} target="_blank" rel="noreferrer">
          {info?.url}
        </a>{' '}
        {t('jitsi_fallback_suffix')}
      </p>
    </>
  )
}
