const LIMA = new Intl.DateTimeFormat('es-PE', {
  timeZone: 'America/Lima',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Las fechas llegan en UTC; solo al mostrarlas se pasan a la hora de Lima. */
export const fechaHora = (iso: string) => LIMA.format(new Date(iso))

const DIA = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric' })

/** El día de Lima de un instante. */
export const soloFecha = (iso: string) => DIA.format(new Date(iso))

/** «2026-12-22» → «22/12/2026». Un día suelto no se convierte de zona horaria. */
export const fechaCorta = (dia: string) => dia.split('-').reverse().join('/')

/** El día de hoy en Lima, como lo pide un campo de fecha. */
export const hoyEnLima = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())
