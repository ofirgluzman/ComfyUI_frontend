/**
 * Typed wrappers around the server-side model download endpoints.
 *
 * One polling endpoint (``models-availability-status``) returns
 * per-id state + metadata + HF auth snapshot. There's no separate
 * metadata cache to maintain on the client.
 */

import { api } from '@/scripts/api'


// --- per-model status ----------------------------------------------------- //

export type ModelState = 'available' | 'missing' | 'downloading'

export interface DownloadProgress {
  bytes_downloaded: number
  total_bytes: number | null
  /** Fraction in [0,1]; null until total_bytes is known. */
  progress: number | null
}

export interface ModelStatusEntry {
  state: ModelState
  progress: DownloadProgress | null
  file_size: number | null
  /** HF-only signal: true if server can fetch with current auth state,
   *  false if gated and lacking access, null for non-HF / probe failure. */
  is_hf_downloadable: boolean | null
}

export interface HfAuthStatus {
  token_available: boolean
  eligible: boolean
}

export interface AvailabilityStatusResponse {
  models: Record<string, ModelStatusEntry>
  hf_auth: HfAuthStatus
}


// --- response envelopes for the other endpoints --------------------------- //

export interface DownloadModelsResponse {
  accepted: boolean
  scheduled: string[]
}

export interface ApiErrorBody {
  error: {
    code: string
    message: string
    details?: Record<string, unknown>
  }
}

export class ServerDownloadError extends Error {
  readonly code: string
  readonly status: number
  readonly details: Record<string, unknown>

  constructor(
    code: string,
    message: string,
    status: number,
    details: Record<string, unknown> = {}
  ) {
    super(message)
    this.code = code
    this.status = status
    this.details = details
  }
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await api.fetchApi(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  if (!res.ok) {
    let parsed: ApiErrorBody | null = null
    try {
      parsed = (await res.json()) as ApiErrorBody
    } catch {
      // Body wasn't JSON; surface a generic error.
    }
    const code = parsed?.error?.code ?? `HTTP_${res.status}`
    const message = parsed?.error?.message ?? res.statusText
    const details = parsed?.error?.details ?? {}
    throw new ServerDownloadError(code, message, res.status, details)
  }
  return (await res.json()) as T
}


// --- model_id helper ------------------------------------------------------ //

/** ``model_id`` = ``"<directory>/<filename>"``, matching the backend's contract. */
export function modelIdFor(directory: string, name: string): string {
  return `${directory}/${name}`
}

/** Per-row state derived for the UI. Pure function of a ModelStatusEntry. */
export type ServerDownloadStatus =
  | 'available'
  | 'missing'
  | 'downloading'
  | 'gated'


// --- endpoints ------------------------------------------------------------ //

export async function fetchAvailabilityStatus(
  models: Record<string, string>
): Promise<AvailabilityStatusResponse> {
  if (Object.keys(models).length === 0) {
    return {
      models: {},
      hf_auth: { token_available: false, eligible: false }
    }
  }
  return postJson<AvailabilityStatusResponse>(
    '/models-availability-status',
    { models }
  )
}

export async function startModelDownloads(
  models: Record<string, string>
): Promise<DownloadModelsResponse> {
  return postJson<DownloadModelsResponse>('/download-models', { models })
}

export async function cancelModelDownload(modelId: string): Promise<void> {
  await postJson<{ cancelled: boolean }>(
    '/cancel-model-download-session',
    { model_id: modelId }
  )
}


// --- HF auth -------------------------------------------------------------- //

export interface HfAuthTokenStatusResponse {
  token_available: boolean
  username: string | null
}

export interface HfAuthLoginStartResponse {
  authorize_url: string
}

export async function fetchHfAuthTokenStatus(): Promise<HfAuthTokenStatusResponse> {
  const res = await api.fetchApi('/hf-auth-token-status')
  if (!res.ok) {
    throw new ServerDownloadError(
      `HTTP_${res.status}`,
      res.statusText,
      res.status
    )
  }
  return (await res.json()) as HfAuthTokenStatusResponse
}

export async function startHfAuthLogin(): Promise<HfAuthLoginStartResponse> {
  return postJson<HfAuthLoginStartResponse>('/hf-auth-login-start', {})
}

export async function logoutHfAuth(): Promise<void> {
  await postJson<{ logged_out: boolean }>('/hf-auth-logout', {})
}
