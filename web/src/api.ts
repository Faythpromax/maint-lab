// Lớp gọi API (hợp đồng: docs/api.md). Ánh xạ lỗi theo ADR 0011.

export type Role = 'manager' | 'technician'
export type Person = { id: string; name: string; email: string }
export type User = Person & { role: Role }
export type Asset = { id: string; code: string; name: string; location: string; active: boolean }
export type Status = 'assigned' | 'in_progress' | 'submitted' | 'approved'
export type Inspection = {
  id: string; code: string; status: Status; revision: number; note: string
  dueAt: string; createdAt: string; submittedAt: string | null; approvedAt: string | null
  asset: Pick<Asset, 'id' | 'code' | 'name' | 'location'>
  assignee: Person
}
export type InspectionEvent = { id: string; from: Status | null; to: Status; reason: string | null; actor: Person; createdAt: string }
export type Photo = { id: string; brightness: number | null; analysisVersion: string | null; createdAt: string; uploader: Person }
export type InspectionDetail = Inspection & { events: InspectionEvent[]; photos: Photo[] }

export type ApiErrorKind = 'network' | 'session' | 'forbidden' | 'credentials' | 'duplicate' | 'notFound' | 'conflict' | 'invalid'
export class ApiError extends Error {
  kind: ApiErrorKind
  code: string
  constructor(kind: ApiErrorKind, code = '', message: string = kind) {
    super(message)
    this.kind = kind
    this.code = code
  }
}

function errorKind(status: number, code: string): ApiErrorKind {
  if (status >= 500) return 'network'
  if (status === 401) return code === 'invalid_credentials' ? 'credentials' : 'session'
  if (status === 403) return 'forbidden'
  if (status === 404) return 'notFound'
  if (status === 409) return code === 'duplicate' ? 'duplicate' : 'conflict'
  return 'invalid'
}

// Câu báo lỗi cho người dùng: conflict và invalid dùng câu của server
export function errorText(e: unknown): string {
  const kind = e instanceof ApiError ? e.kind : 'network'
  if (kind === 'conflict' || kind === 'invalid') return (e as ApiError).message
  if (kind === 'forbidden') return 'Bạn không có quyền thực hiện thao tác này.'
  if (kind === 'notFound') return 'Không tìm thấy dữ liệu.'
  return 'Không kết nối được máy chủ. Vui lòng thử lại.'
}

const TOKEN = 'token'
export const clearToken = () => sessionStorage.removeItem(TOKEN)

async function request<T>(path: string, init: RequestInit = {}, read: (r: Response) => Promise<T> = (r) => r.json()): Promise<T> {
  const headers = new Headers(init.headers)
  const token = sessionStorage.getItem(TOKEN)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  try {
    // shortcut: chung một hạn 15s cho cả tải ảnh, tách riêng khi chạy qua mạng chậm
    const res = await fetch(`/api${path}`, { ...init, headers, signal: AbortSignal.timeout(15_000) })
    if (!res.ok) {
      const body = await res.json() as { code: string; message: string }
      throw new ApiError(errorKind(res.status, body.code), body.code, body.message)
    }
    return res.status === 204 ? undefined as T : await read(res)
  } catch (e) {
    // Không kết nối được, quá giờ hoặc phản hồi không đọc được
    throw e instanceof ApiError ? e : new ApiError('network')
  }
}

const send = <T>(method: 'POST' | 'PATCH', path: string, body: unknown) =>
  request<T>(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

export async function login(email: string, password: string): Promise<User> {
  clearToken()
  const { accessToken } = await send<{ accessToken: string }>('POST', '/auth/login', { email, password })
  sessionStorage.setItem(TOKEN, accessToken)
  try {
    return await request<User>('/me')
  } catch (e) {
    clearToken()
    throw e
  }
}

export const listAssets = () => request<Asset[]>('/assets')
export const createAsset = (a: Pick<Asset, 'code' | 'name' | 'location'>) => send<Asset>('POST', '/assets', a)
export const updateAsset = (id: string, a: Pick<Asset, 'name' | 'location'>) => send<Asset>('PATCH', `/assets/${encodeURIComponent(id)}`, a)
export const listTechnicians = () => request<Person[]>('/technicians')
export const listInspections = (assetId?: string) =>
  request<Inspection[]>(assetId ? `/inspections?assetId=${encodeURIComponent(assetId)}` : '/inspections')
export const getInspection = (id: string) => request<InspectionDetail>(`/inspections/${encodeURIComponent(id)}`)
export const createInspection = (body: { assetId: string; assignedTo: string; dueAt: string; note: string }) =>
  send<InspectionDetail>('POST', '/inspections', body)
// Ảnh cần header Authorization nên không dùng thẳng <img src>
export const photoBlob = (id: string) => request(`/photos/${encodeURIComponent(id)}/content`, {}, (r) => r.blob())
