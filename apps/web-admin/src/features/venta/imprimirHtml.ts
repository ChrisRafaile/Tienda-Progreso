const MARCO = 'ticket-para-imprimir'

/**
 * Imprime un documento propio en un marco oculto, sin abrir otra pestaña. Aislado y sin scripts.
 * El foco vuelve donde estaba: si se quedara en el marco, se perdería la siguiente lectura.
 */
export function imprimirHtml(html: string): void {
  document.getElementById(MARCO)?.remove()
  const { documento, estilos } = separarEstilos(html)
  const marco = document.createElement('iframe')
  marco.id = MARCO
  marco.title = 'Ticket para imprimir'
  marco.setAttribute('aria-hidden', 'true')
  marco.setAttribute('sandbox', 'allow-same-origin allow-modals')
  marco.tabIndex = -1
  marco.style.cssText = 'position:fixed;width:0;height:0;border:0'
  marco.srcdoc = documento
  marco.onload = () => {
    const ventana = marco.contentWindow as (Window & typeof globalThis) | null
    if (!ventana) return
    const hoja = new ventana.CSSStyleSheet()
    hoja.replaceSync(estilos)
    ventana.document.adoptedStyleSheets = [hoja]

    const antes = document.activeElement
    ventana.print()
    if (antes instanceof HTMLElement) antes.focus()
  }
  document.body.appendChild(marco)
}

/** El marco hereda la CSP de la web, que no admite `<style>`: ese texto entra como hoja construida. */
function separarEstilos(html: string) {
  const documento = new DOMParser().parseFromString(html, 'text/html')
  const etiquetas = [...documento.querySelectorAll('style')]
  etiquetas.forEach((etiqueta) => etiqueta.remove())
  return {
    documento: `<!doctype html>${documento.documentElement.outerHTML}`,
    estilos: etiquetas.map((etiqueta) => etiqueta.textContent).join('\n'),
  }
}
