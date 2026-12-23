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
