import { loadEnv, type Plugin } from 'vite'

/** La cabecera del hosting no conoce la dirección de la API y admite cualquier `https:`. */
export function soloEstaApi(url: string): string {
  if (!URL.canParse(url)) throw new Error(`VITE_API_URL no es una dirección completa: ${url}`)
  return `connect-src 'self' ${new URL(url).origin}`
}

/** Al compilar, la propia página cierra ese hueco. El navegador aplica las dos políticas a la vez. */
export function csp(): Plugin {
  let politica = ''
  return {
    name: 'csp',
    apply: 'build',
    configResolved({ mode, envDir }) {
      politica = soloEstaApi(loadEnv(mode, envDir || process.cwd()).VITE_API_URL ?? 'http://localhost:8000/api')
    },
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: politica }, injectTo: 'head-prepend' },
    ],
  }
}
