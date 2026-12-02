import { api } from '../../../lib/api'
import type { User } from '../../../lib/types'

export type RecoveryTeam = { id: number; name: string }
export type PasskeySummary = { id: number; name: string; created_at: string; last_used_at: string | null }
export type PasskeyOptionsResponse = { challenge_id: string; public_key: Record<string, unknown> }

const fromBase64Url = (value: string): ArrayBuffer => {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
  const binary = window.atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes.buffer
}

const toBase64Url = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i])
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export const startOAuthSignIn = (provider: string) =>
  api.post<{ authorize_url: string }>(`/auth/oauth/${provider}/start/`)

export const requestRecoveryCode = (email: string) =>
  api.post<{ challenge_id: string; detail: string }>('/auth/password-reset/request/', { email })

export const requestHrPasswordReset = (identifier: string) =>
  api.post<{ detail: string }>('/auth/password-reset/hr-request/', { identifier })

export const verifyRecoveryCode = (challenge_id: string, code: string) =>
  api.post<{ identity_token: string; teams: RecoveryTeam[] }>('/auth/password-reset/verify-code/', { challenge_id, code })

export const resendPasswordResetLink = (challenge_id: string, identity_token: string) =>
  api.post<{ detail: string }>('/auth/password-reset/resend-link/', { challenge_id, identity_token })

export const verifyRecoveryProfile = (payload: {
  challenge_id: string
  identity_token: string
  email: string
  role: string
  team_id: number | null
}) => api.post<{ detail: string }>('/auth/password-reset/verify-profile/', payload)

export const finishPasswordReset = (payload: {
  challenge_id: string
  token: string
  new_password: string
  confirm_password: string
}) => api.post<{ detail: string }>('/auth/password-reset/finish/', payload)

export const fetchPasskeys = () => api.get<PasskeySummary[]>('/auth/passkeys/')
export const removePasskey = (id: number) => api.del<void>(`/auth/passkeys/${id}/`)

export async function registerPasskey(name: string) {
  if (!navigator.credentials || !window.PublicKeyCredential) throw new Error('Passkeys are not supported by this browser.')
  const options = await api.post<PasskeyOptionsResponse>('/auth/passkeys/registration/options/')
  const publicKey = options.public_key as {
    challenge: string
    user: { id: string; [key: string]: unknown }
    excludeCredentials?: Array<{ id: string; [key: string]: unknown }>
    [key: string]: unknown
  }
  const credential = await navigator.credentials.create({
    publicKey: {
      ...publicKey,
      challenge: fromBase64Url(publicKey.challenge),
      user: { ...publicKey.user, id: fromBase64Url(publicKey.user.id) },
      excludeCredentials: publicKey.excludeCredentials?.map((item) => ({ ...item, id: fromBase64Url(item.id) })),
    } as PublicKeyCredentialCreationOptions,
  })
  if (!(credential instanceof PublicKeyCredential)) throw new Error('The passkey setup was cancelled.')
  const response = credential.response as AuthenticatorAttestationResponse
  const transports = typeof response.getTransports === 'function' ? response.getTransports() : []
  await api.post('/auth/passkeys/registration/verify/', {
    challenge_id: options.challenge_id,
    name,
    credential: {
      id: credential.id,
      rawId: toBase64Url(credential.rawId),
      type: credential.type,
      response: {
        clientDataJSON: toBase64Url(response.clientDataJSON),
        attestationObject: toBase64Url(response.attestationObject),
        transports,
      },
      clientExtensionResults: credential.getClientExtensionResults(),
      authenticatorAttachment: credential.authenticatorAttachment,
    },
  })
}

export async function authenticateWithPasskey() {
  if (!navigator.credentials || !window.PublicKeyCredential) throw new Error('Passkeys are not supported by this browser.')
  const options = await api.post<PasskeyOptionsResponse>('/auth/passkeys/authentication/options/')
  const publicKey = options.public_key as {
    challenge: string
    allowCredentials?: Array<{ id: string; [key: string]: unknown }>
    [key: string]: unknown
  }
  const credential = await navigator.credentials.get({
    publicKey: {
      ...publicKey,
      challenge: fromBase64Url(publicKey.challenge),
      allowCredentials: publicKey.allowCredentials?.map((item) => ({ ...item, id: fromBase64Url(item.id) })),
    } as PublicKeyCredentialRequestOptions,
  })
  if (!(credential instanceof PublicKeyCredential)) throw new Error('Passkey sign-in was cancelled.')
  const response = credential.response as AuthenticatorAssertionResponse
  return api.post<{ access: string; user: User }>('/auth/passkeys/authentication/verify/', {
    challenge_id: options.challenge_id,
    credential: {
      id: credential.id,
      rawId: toBase64Url(credential.rawId),
      type: credential.type,
      response: {
        authenticatorData: toBase64Url(response.authenticatorData),
        clientDataJSON: toBase64Url(response.clientDataJSON),
        signature: toBase64Url(response.signature),
        userHandle: response.userHandle ? toBase64Url(response.userHandle) : null,
      },
      clientExtensionResults: credential.getClientExtensionResults(),
      authenticatorAttachment: credential.authenticatorAttachment,
    },
  })
}
