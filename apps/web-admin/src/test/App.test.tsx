import { fireEvent, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { abrir } from '@/test/servidor'

it('fuerza el tema elegido y vuelve a seguir al sistema', () => {
  abrir()

  fireEvent.click(screen.getByLabelText('Oscuro'))
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('progreso.tema')).toBe('dark')

  fireEvent.click(screen.getByLabelText('Sistema'))
  expect(document.documentElement.dataset.theme).toBeUndefined()
  expect(localStorage.getItem('progreso.tema')).toBeNull()
})
