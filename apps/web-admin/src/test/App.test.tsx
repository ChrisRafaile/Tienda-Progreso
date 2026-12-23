import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { App } from '@/app/App'

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

it('fuerza el tema elegido y vuelve a seguir al sistema', () => {
  render(<App />)

  fireEvent.click(screen.getByLabelText('Oscuro'))
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('progreso.tema')).toBe('dark')

  fireEvent.click(screen.getByLabelText('Sistema'))
  expect(document.documentElement.dataset.theme).toBeUndefined()
  expect(localStorage.getItem('progreso.tema')).toBeNull()
})
