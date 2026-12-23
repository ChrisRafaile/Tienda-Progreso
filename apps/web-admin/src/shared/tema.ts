export type Tema = 'sistema' | 'light' | 'dark'

const CLAVE = 'progreso.tema'

export function leerTema(): Tema {
  const guardado = localStorage.getItem(CLAVE)
  return guardado === 'light' || guardado === 'dark' ? guardado : 'sistema'
}

export function aplicarTema(tema: Tema): void {
  const raiz = document.documentElement
  if (tema === 'sistema') {
    delete raiz.dataset.theme
    localStorage.removeItem(CLAVE)
    return
  }
  raiz.dataset.theme = tema
  localStorage.setItem(CLAVE, tema)
}
