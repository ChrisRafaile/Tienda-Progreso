import { fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { imprimirHtml } from '@/features/venta/imprimirHtml'

describe('imprimirHtml', () => {
  it('imprime el ticket en un marco aislado y devuelve el foco donde estaba', () => {
    const campo = document.body.appendChild(document.createElement('input'))
    campo.focus()

    imprimirHtml('<p>primero</p>')
    imprimirHtml('<p>ticket</p>')

    const marcos = document.querySelectorAll('iframe')
    expect(marcos).toHaveLength(1)
    const marco = marcos[0] as HTMLIFrameElement
    expect(marco.srcdoc).toBe('<p>ticket</p>')
    // Sin `allow-scripts`: lo que traiga el ticket no se ejecuta.
    expect(marco.getAttribute('sandbox')).toBe('allow-same-origin allow-modals')

    const imprimir = vi.fn(() => marco.focus())
    Object.defineProperty(marco, 'contentWindow', { value: { print: imprimir } })
    fireEvent.load(marco)

    expect(imprimir).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(campo)
    campo.remove()
    marco.remove()
  })
})
