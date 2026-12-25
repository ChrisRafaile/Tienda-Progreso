const MARCO = 'ticket-para-imprimir'

/**
 * Imprime un documento propio en un marco oculto, sin abrir otra pestaña. Aislado y sin scripts.
 * El foco vuelve donde estaba: si se quedara en el marco, se perdería la siguiente lectura.
 */
export function imprimirHtml(html: string): void {
  document.getElementById(MARCO)?.remove()
  const marco = document.createElement('iframe')
  marco.id = MARCO
  marco.title = 'Ticket para imprimir'
  marco.setAttribute('aria-hidden', 'true')
  marco.setAttribute('sandbox', 'allow-same-origin allow-modals')
  marco.tabIndex = -1
  marco.style.cssText = 'position:fixed;width:0;height:0;border:0'
  marco.srcdoc = html
  marco.onload = () => {
    const antes = document.activeElement
    marco.contentWindow?.print()
    if (antes instanceof HTMLElement) antes.focus()
  }
  document.body.appendChild(marco)
}
