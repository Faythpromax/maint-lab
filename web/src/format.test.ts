import { describe, expect, it } from 'vitest'
import { avatarText, brightnessLevel, eventTitle, shortName, splitName } from './format'

describe('tên người', () => {
  it('splitName tách người và đội ở " - " đầu tiên', () => {
    expect(splitName('Nguyễn Văn A - Đội Cơ điện')).toEqual({ person: 'Nguyễn Văn A', team: 'Đội Cơ điện' })
    expect(splitName('Quản lý')).toEqual({ person: 'Quản lý', team: '' })
  })

  it('avatarText lấy chữ đầu của từ cuối', () => {
    expect(avatarText('Nguyễn Văn A - Đội Cơ điện')).toBe('A')
    expect(avatarText('an')).toBe('A')
  })

  it('shortName lấy phần trước @', () => {
    expect(shortName('tech-a@gmail.com')).toBe('tech-a')
  })
})

describe('chi tiết phiếu (W07)', () => {
  it('brightnessLevel: dưới 60 là tối, null là không có số đo', () => {
    expect([null, 0, 59, 60].map(brightnessLevel)).toEqual(['none', 'dark', 'dark', 'ok'])
  })

  it('eventTitle theo cặp trạng thái', () => {
    expect(eventTitle(null, 'assigned')).toBe('Tạo và giao phiếu')
    expect(eventTitle('assigned', 'in_progress')).toBe('Bắt đầu thực hiện')
    expect(eventTitle('submitted', 'in_progress')).toBe('Trả lại phiếu')
    expect(eventTitle('in_progress', 'submitted')).toBe('Nộp phiếu kiểm tra')
    expect(eventTitle('submitted', 'approved')).toBe('Duyệt phiếu')
  })
})
