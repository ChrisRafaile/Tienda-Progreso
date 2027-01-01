import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/styles/tokens.css', 'utf8')
const tokens = new Map(
  [...css.matchAll(/--([\w-]+): light-dark\((#[\da-f]{6}), (#[\da-f]{6})\)/g)].map(
    ([, nombre, claro, oscuro]) => [nombre!, { claro: claro!, oscuro: oscuro! }],
  ),
)

function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contraste(a: string, b: string): number {
  const [clara, oscura] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number]
  return (clara + 0.05) / (oscura + 0.05)
}

const FONDOS = ['bg-canvas', 'bg-surface', 'bg-elevated']
const TEXTOS = ['text-primary', 'text-muted', 'accent', 'status-success', 'status-warning', 'status-danger']

const PARES: [texto: string, fondo: string, minimo: number][] = [
  ...TEXTOS.flatMap((t) => FONDOS.map((f): [string, string, number] => [t, f, 4.5])),
  ...FONDOS.map((f): [string, string, number] => ['border-strong', f, 3]),
  ['on-accent', 'accent', 4.5],
  ['on-accent', 'accent-hover', 4.5],
  ['text-primary', 'accent-soft', 4.5],
  ['accent', 'accent-soft', 4.5],
  ['status-success', 'status-success-soft', 4.5],
  ['status-warning', 'status-warning-soft', 4.5],
  ['text-primary', 'status-warning-soft', 4.5],
  ['status-danger', 'status-danger-soft', 4.5],
]

// El logo no cambia con el tema: sus letras se leen por el borde crema.
const DEL_LOGO = [
  ['marca-crema', 'marca-azul'],
  ['marca-crema', 'marca-franja'],
  ['marca-rojo', 'marca-crema'],
]

it.each(DEL_LOGO)('%s sobre %s llega a 4.5:1', (letra, fondo) => {
  const color = (token: string) => css.match(new RegExp(`--${token}: (#[\\da-f]{6})`))![1]!
  expect(contraste(color(letra!), color(fondo!))).toBeGreaterThanOrEqual(4.5)
})

describe.each(['claro', 'oscuro'] as const)('contraste WCAG AA en modo %s', (modo) => {
  it.each(PARES)('%s sobre %s llega a %s:1', (texto, fondo, minimo) => {
    const a = tokens.get(texto)?.[modo]
    const b = tokens.get(fondo)?.[modo]
    expect(a, `token --${texto}`).toBeDefined()
    expect(b, `token --${fondo}`).toBeDefined()
    expect(contraste(a!, b!)).toBeGreaterThanOrEqual(minimo)
  })
})
