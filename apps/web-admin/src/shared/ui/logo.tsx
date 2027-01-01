import { ANCHO_DIRECCION, ANCHO_NOMBRE, DIRECCION, LETRA, NOMBRE } from '@/shared/ui/logo-trazos'

/** Letras terracota con borde crema, como en la fachada. El borde es lo que contrasta con el azul. */
const LETRAS = 'fill-marca-rojo stroke-marca-crema [paint-order:stroke] [stroke-linejoin:round]'
const MARGEN = 140
const ANCHO = ANCHO_NOMBRE + 2 * MARGEN
const FRANJA = 770
const ESCALA = ANCHO_NOMBRE / ANCHO_DIRECCION

/** El letrero completo, con la dirección. Los colores son de la fachada: iguales en claro y oscuro. */
export function Letrero({ className }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${ANCHO} 1120`} role="img" aria-label="Progreso, Av. Los Héroes N° 413" className={className}>
      <rect width={ANCHO} height="1120" rx="50" className="fill-marca-azul" />
      <path d={`M0 ${FRANJA}H${ANCHO}v300a50 50 0 0 1-50 50H50a50 50 0 0 1-50-50z`} className="fill-marca-franja" />
      <path d={`M0 ${FRANJA}H${ANCHO}`} strokeWidth="14" className="stroke-marca-crema" />
      <path d={NOMBRE} transform={`translate(${MARGEN} 640)`} strokeWidth="50" className={LETRAS} />
      <path d={DIRECCION} transform={`translate(${MARGEN} 1048) scale(${ESCALA})`} className="fill-marca-crema" />
    </svg>
  )
}

/** Solo el nombre, para donde la dirección no se leería. */
export function Nombre({ className }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${ANCHO} 780`} role="img" aria-label="Progreso" className={className}>
      <rect width={ANCHO} height="780" rx="100" className="fill-marca-azul" />
      <path d={NOMBRE} transform={`translate(${MARGEN} 640)`} strokeWidth="60" className={LETRAS} />
    </svg>
  )
}

/** La «P» sola, como el ícono de la aplicación. */
export function Monograma({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 5120 5120" aria-hidden className={className}>
      <rect width="5120" height="5120" rx="900" className="fill-marca-azul" />
      <path d="M0 4440h5120a900 680 0 0 1-900 680H900a900 680 0 0 1-900-680z" className="fill-marca-franja" />
      <path d={LETRA} transform="translate(1417 3900)" strokeWidth="420" className={LETRAS} />
    </svg>
  )
}
