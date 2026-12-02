import { StrictMode } from 'react'
import { render, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../lib/i18n'
import { ToastProvider } from '../components/Toast'
import { joinMeeting } from '../features/meetings/api/meetingsApi'
import MeetingRoomPage from './MeetingRoomPage'

vi.mock('../features/meetings/api/meetingsApi', () => ({ joinMeeting: vi.fn() }))
vi.mock('../features/auth/hooks/useAuth', () => ({
  useAuth: () => ({ user: { full_name: 'Test User', username: 'tester' } }),
}))

const originalExternalApi = window.JitsiMeetExternalAPI

afterEach(() => {
  window.JitsiMeetExternalAPI = originalExternalApi
})

describe('MeetingRoomPage', () => {
  it('keeps a single Jitsi embed when React StrictMode replays mount effects', async () => {
    const createEmbed = vi.fn()
    const disposeEmbed = vi.fn()

    class MockJitsiApi {
      private iframe: HTMLIFrameElement

      constructor(_domain: string, options: Record<string, unknown>) {
        createEmbed()
        this.iframe = document.createElement('iframe')
        ;(options.parentNode as HTMLElement).appendChild(this.iframe)
      }

      dispose() {
        disposeEmbed()
        this.iframe.remove()
      }
    }

    window.JitsiMeetExternalAPI = MockJitsiApi as unknown as typeof window.JitsiMeetExternalAPI
    vi.mocked(joinMeeting).mockResolvedValue({
      room: 'team-room',
      url: 'https://meet.example.com/team-room',
      token: 'demo-token-team-room',
      title: 'Team sync',
    })

    const view = render(
      <StrictMode>
        <MemoryRouter initialEntries={['/meetings/7/room']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <I18nProvider>
            <ToastProvider>
              <Routes>
                <Route path="/meetings/:meetingId/room" element={<MeetingRoomPage />} />
              </Routes>
            </ToastProvider>
          </I18nProvider>
        </MemoryRouter>
      </StrictMode>,
    )

    await waitFor(() => expect(createEmbed).toHaveBeenCalledTimes(1))
    expect(view.container.querySelectorAll('.jitsi-frame iframe')).toHaveLength(1)
    view.unmount()
    expect(disposeEmbed).toHaveBeenCalledTimes(1)
  })
})
