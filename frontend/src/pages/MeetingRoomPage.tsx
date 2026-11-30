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

export default function MeetingRoomPage() {
  const { meetingId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { t } = useI18n()
  const { user } = useAuth()
  const [info, setInfo] = useState<{ room: string; url: string; token: string; title: string } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const apiRef = useRef<JitsiApi | null>(null)

  useEffect(() => {
    if (!meetingId) return
    void joinMeeting(Number(meetingId))
      .then(setInfo)
      .catch((e) => toast(e instanceof Error ? e.message : 'Could not join'))
  }, [meetingId, toast])

  // Load the external Jitsi Meet API script and embed the room.
  useEffect(() => {
    if (!info) return
    const start = () => {
      if (!window.JitsiMeetExternalAPI || !containerRef.current) return
      apiRef.current = new window.JitsiMeetExternalAPI(JITSI_DOMAIN, {
        roomName: info.room,
        parentNode: containerRef.current,
        jwt: info.token.startsWith('demo-token') ? undefined : info.token,
        width: '100%',
        height: '100%',
        userInfo: { displayName: user?.full_name || user?.username || '' },
        configOverwrite: { prejoinPageEnabled: false, startWithAudioMuted: true },
        interfaceConfigOverwrite: { SHOW_JITSI_WATERMARK: false },
      })
    }
    if (window.JitsiMeetExternalAPI) {
      start()
    } else {
      const existing = document.getElementById('jitsi-external-api') as HTMLScriptElement | null
      if (existing) {
        existing.addEventListener('load', start)
      } else {
        const script = document.createElement('script')
        script.id = 'jitsi-external-api'
        script.src = `https://${JITSI_DOMAIN}/external_api.js`
        script.async = true
        script.onload = start
        script.onerror = () => toast('Jitsi could not be loaded — check JITSI_DOMAIN')
        document.body.appendChild(script)
      }
    }
    return () => {
      try {
        apiRef.current?.dispose()
      } catch {
        /* ignore */
      }
      apiRef.current = null
    }
  }, [info, toast, user?.full_name, user?.username])

  return (
    <>
      <section className="head">
        <div>
          <div className="eyebrow">Jitsi meeting</div>
          <h1>{info?.title || 'Meeting room'}</h1>
          <p className="sub">Secure video room · {info?.room || '…'}</p>
        </div>
        <button className="btn ghost" onClick={() => navigate('/meetings')}>
          ← {t('meetings')}
        </button>
      </section>
      <div ref={containerRef} className="jitsi-frame" />
      <p className="muted" style={{ fontSize: 11 }}>
        If the embedded room does not load, open{' '}
        <a href={info?.url} target="_blank" rel="noreferrer">
          {info?.url}
        </a>{' '}
        in a new tab.
      </p>
    </>
  )
}
