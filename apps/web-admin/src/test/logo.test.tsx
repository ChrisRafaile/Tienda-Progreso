import { readFileSync } from 'node:fs'
import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Letrero, Monograma, Nombre } from '@/shared/ui/logo'

it('el letrero y el nombre se anuncian; el monograma acompaña a un texto', () => {
  const { container } = render(
    <>
      <Letrero />
      <Nombre />
      <Monograma />
    </>,
  )

  expect(screen.getByRole('img', { name: 'Progreso, Av. Los Héroes N° 413' })).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Progreso' })).toBeInTheDocument()
  expect(screen.getAllByRole('img')).toHaveLength(2)
  // La CSP no admite estilos en línea ni nada de fuera.
  expect(container.innerHTML).not.toMatch(/style=|href=|url\(/)
})

it('el ícono usa los mismos colores que los tokens', () => {
  const css = readFileSync('src/styles/tokens.css', 'utf8')
  const icono = readFileSync('public/icono.svg', 'utf8')
  const colores = [...css.matchAll(/--marca-[\w-]+: (#[\da-f]{6})/g)].map((c) => c[1])

  expect(colores).toHaveLength(4)
  expect(new Set(icono.match(/#[\da-f]{6}/g))).toEqual(new Set(colores))
})
