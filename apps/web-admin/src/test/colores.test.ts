import { globSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('solo tokens.css contiene colores literales', () => {
  const infractores = globSync('src/**/*.{ts,tsx,css}')
    .filter((ruta) => !ruta.endsWith('tokens.css') && !ruta.includes('.test.'))
    .filter((ruta) => /#[\da-f]{3,8}\b|\b(rgb|hsl|oklch|oklab)a?\(/i.test(readFileSync(ruta, 'utf8')))

  expect(infractores).toEqual([])
})
