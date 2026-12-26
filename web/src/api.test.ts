import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, clearToken, createAsset, createInspection, errorText, listAssets, listInspections, login, photoBlob, updateAsset } from './api'
import { isOverdue } from './format'

const store = new Map<string, string>()
const fetchMock = vi.fn<typeof fetch>()
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
const fail = (status: number, code: string) => fetchMock.mockResolvedValue(json(status, { code, message: `lỗi ${code}` }))
const headerOf = (call: number) => new Headers(fetchMock.mock.calls[call][1]?.headers).get('Authorization')

beforeEach(() => {
  store.clear()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v) },
    removeItem: (k: string) => { store.delete(k) },
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('ánh xạ lỗi theo ADR 0011', () => {
  it.each([
    [401, 'invalid_credentials', 'credentials'],
    [401, 'unauthorized', 'session'],
    [403, 'forbidden', 'forbidden'],
    [404, 'not_found', 'notFound'],
    [409, 'duplicate', 'duplicate'],
    [409, 'asset_has_open_inspection', 'conflict'],
    [409, 'revision_mismatch', 'conflict'],
    [413, 'payload_too_large', 'invalid'],
    [422, 'invalid_input', 'invalid'],
    [400, 'bad_request', 'invalid'],
    [500, 'internal_error', 'network'],
    [502, 'bad_gateway', 'network'],
  ])('%i %s → %s, giữ code và message', async (status, code, kind) => {
    fail(status, code)
    await expect(listAssets()).rejects.toMatchObject({ kind, code, message: `lỗi ${code}` })
  })

  it('fetch ném lỗi → network', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(listAssets()).rejects.toMatchObject({ kind: 'network' })
  })

  it.each([200, 404, 500])('phản hồi %i không đọc được → network', async (status) => {
    fetchMock.mockResolvedValue(new Response('<html>', { status }))
    const error = await listAssets().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ kind: 'network' })
  })

  it('tải ảnh gặp 401 → session, không phải lỗi ảnh', async () => {
    fail(401, 'unauthorized')
    await expect(photoBlob('p1')).rejects.toMatchObject({ kind: 'session' })
  })
})

describe('request', () => {
  it('đăng nhập: gọi /api/me bằng token vừa nhận, các lệnh sau kèm token', async () => {
    const me = { id: '1', email: 'a@b.c', name: 'A', role: 'manager' }
    fetchMock.mockResolvedValueOnce(json(200, { accessToken: 'T' }))
      .mockResolvedValueOnce(json(200, me))
      .mockResolvedValueOnce(json(200, []))
    await expect(login('a@b.c', 'x')).resolves.toEqual(me)
    await listAssets()
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(['/api/auth/login', '/api/me', '/api/assets'])
    expect([headerOf(0), headerOf(1), headerOf(2)]).toEqual([null, 'Bearer T', 'Bearer T'])
    clearToken()
    fetchMock.mockResolvedValueOnce(json(200, []))
    await listAssets()
    expect(headerOf(3)).toBeNull()
  })

  it('/api/me lỗi thì không giữ token', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { accessToken: 'T' })).mockResolvedValueOnce(json(500, {}))
    await expect(login('a@b.c', 'x')).rejects.toMatchObject({ kind: 'network' })
    expect(store.size).toBe(0)
  })

  it('204 → undefined', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    await expect(listAssets()).resolves.toBeUndefined()
  })

  it('POST gửi JSON', async () => {
    fetchMock.mockResolvedValue(json(201, { id: 'i1' }))
    const body = { assetId: 'a', assignedTo: 't', dueAt: '2027-01-01T00:00:00.000Z', note: '' }
    await createInspection(body)
    const init = fetchMock.mock.calls[0][1]!
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json')
    expect(JSON.parse(init.body as string)).toEqual(body)
  })
})

describe('ảnh, thiết bị, câu báo lỗi', () => {
  it('photoBlob trả Blob đúng từng byte', async () => {
    const bytes = new Uint8Array([137, 80, 78, 71, 0, 255])
    fetchMock.mockResolvedValue(new Response(bytes, { status: 200 }))
    const blob = await photoBlob('p1')
    expect(fetchMock.mock.calls[0][0]).toBe('/api/photos/p1/content')
    expect(blob).toBeInstanceOf(Blob)
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(bytes)
  })

  it.each([
    ['createAsset', () => createAsset({ code: 'TB-1', name: 'N', location: 'L' }), 'POST', '/api/assets', { code: 'TB-1', name: 'N', location: 'L' }],
    ['updateAsset', () => updateAsset('a1', { name: 'N', location: '' }), 'PATCH', '/api/assets/a1', { name: 'N', location: '' }],
  ])('%s gửi đúng method, path, body', async (_name, call, method, path, body) => {
    fetchMock.mockResolvedValue(json(200, {}))
    await call()
    const [url, init] = fetchMock.mock.calls[0]
    expect([url, init!.method]).toEqual([path, method])
    expect(JSON.parse(init!.body as string)).toEqual(body)
  })

  it('errorText: conflict, invalid dùng câu server; network dùng câu kết nối', () => {
    expect(errorText(new ApiError('conflict', 'c', 'Câu của server'))).toBe('Câu của server')
    expect(errorText(new ApiError('invalid', 'c', 'Dữ liệu sai: name'))).toBe('Dữ liệu sai: name')
    expect(errorText(new ApiError('network'))).toBe('Không kết nối được máy chủ. Vui lòng thử lại.')
  })
})

describe('danh sách phiếu', () => {
  it('listInspections lọc theo thiết bị', async () => {
    fetchMock.mockImplementation(async () => json(200, []))
    await listInspections()
    await listInspections('a b')
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(['/api/inspections', '/api/inspections?assetId=a%20b'])
  })
})

describe('quá hạn (W02, W06)', () => {
  const past = new Date(Date.now() - 1000).toISOString()
  const future = new Date(Date.now() + 60_000).toISOString()
  it.each([
    ['assigned', past, true],
    ['in_progress', past, true],
    ['submitted', past, false],
    ['approved', past, false],
    ['assigned', future, false],
  ] as const)('%s → %s', (status, dueAt, expected) => expect(isOverdue({ status, dueAt })).toBe(expected))
})
