import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { soloEstaApi } from '../../csp'

const toml = readFileSync('../../netlify.toml', 'utf8')
const politica = Object.fromEntries(
  (/Content-Security-Policy = """([^"]+)"""/.exec(toml)?.[1] ?? '')
    .split(';')
    .map((regla) => regla.replace(/\\\n/g, ' ').trim().split(/\s+/))
    .filter(([nombre]) => nombre)
    .map(([nombre = '', ...origenes]) => [nombre, origenes.join(' ')]),
)

describe('CSP', () => {
  it('parte de no permitir nada y solo admite código y estilos propios', () => {
    expect(politica).toMatchObject({
      'default-src': "'none'",
      'script-src': "'self'",
      'style-src': "'self'",
      'frame-ancestors': "'none'",
      'base-uri': "'none'",
      'form-action': "'none'",
    })
    expect(Object.values(politica).join(' ')).not.toMatch(/unsafe|\*/)
  })

  it('la web compilada solo habla con su API, no con cualquier dirección', () => {
    expect(soloEstaApi('https://api.ejemplo.test/api')).toBe("connect-src 'self' https://api.ejemplo.test")
    expect(() => soloEstaApi('api.ejemplo.test/api')).toThrow('VITE_API_URL')
  })
})
