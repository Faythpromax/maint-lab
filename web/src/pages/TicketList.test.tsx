import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import TicketList from './TicketList'

describe('TicketList (W06)', () => {
  it('manager thấy nút dẫn tới W05', () => {
    render(<TicketList role="manager" />)
    expect(screen.getByRole('link', { name: /Tạo & Giao phiếu/ }).getAttribute('href')).toBe('#/tickets/new')
  })

  it('technician không thấy nút', () => {
    render(<TicketList role="technician" />)
    expect(screen.queryByRole('link', { name: /Tạo & Giao phiếu/ })).toBeNull()
  })
})
