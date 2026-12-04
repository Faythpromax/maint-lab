import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import Devices from './Devices'

afterEach(() => history.replaceState(null, '', '/'))

describe('Devices (W03)', () => {
  it('đúng: tải xong thì hiện danh sách và lọc theo từ khóa', async () => {
    render(<Devices />)
    expect(await screen.findByText('TB-001', {}, { timeout: 3000 })).toBeTruthy()
    await userEvent.type(screen.getByPlaceholderText(/Tìm kiếm/), 'quạt')
    expect(screen.queryByText('TB-001')).toBeNull()
    expect(screen.getByText('TB-004')).toBeTruthy()
  })

  it('rỗng: từ khóa không khớp hiện "Không có kết quả"', async () => {
    render(<Devices />)
    await screen.findByText('TB-001', {}, { timeout: 3000 })
    await userEvent.type(screen.getByPlaceholderText(/Tìm kiếm/), 'zzz')
    expect(screen.getByText('Không có kết quả')).toBeTruthy()
  })

  it('lỗi: API lỗi mạng hiện thông báo và nút Thử lại', async () => {
    history.replaceState(null, '', '/?fail=network')
    render(<Devices />)
    expect(await screen.findByText('Không thể tải danh sách thiết bị', {}, { timeout: 3000 })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeTruthy()
  })
})
