/** Entrega al navegador un archivo ya descargado. */
export function guardarArchivo(contenido: Blob, nombre: string): void {
  const direccion = URL.createObjectURL(contenido)
  const enlace = document.createElement('a')
  enlace.href = direccion
  enlace.download = nombre
  enlace.click()
  // Soltarla en el acto corta la descarga en algunos navegadores.
  setTimeout(() => URL.revokeObjectURL(direccion), 60_000)
}
