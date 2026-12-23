import { Eye, EyeOff } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useSesion } from '@/features/acceso/sesion'
import { mensajeDe } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'

function useIngreso() {
  const { ingresar } = useSesion()
  const [error, setError] = useState<string>()
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const datos = new FormData(evento.currentTarget)
    setError(undefined)
    setEnviando(true)
    try {
      await ingresar(String(datos.get('usuario')), String(datos.get('password')))
    } catch (fallo) {
      setError(mensajeDe(fallo))
      setEnviando(false)
    }
  }

  return { enviar, error, enviando }
}

export function PantallaIngreso({ aviso }: { aviso?: string | undefined }) {
  const { enviar, error, enviando } = useIngreso()
  const [visible, setVisible] = useState(false)
  const Ojo = visible ? EyeOff : Eye

  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-10">
      <div>
        <h1 className="text-xl font-semibold">Progreso</h1>
        <p className="text-muted-foreground">Ingresa para continuar.</p>
      </div>
      {aviso && (
        <p role="status" className="rounded-lg border bg-warning-soft p-3 text-sm text-warning">
          {aviso}
        </p>
      )}
      <form onSubmit={(e) => void enviar(e)} className="flex flex-col gap-4">
        <Campo etiqueta="Usuario" name="usuario" autoComplete="username" autoCapitalize="none" spellCheck={false} required autoFocus />
        <div className="relative">
          <Campo etiqueta="Contraseña" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" required className="pr-12" />
          <button
            type="button"
            aria-label="Mostrar contraseña"
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
            className="absolute right-0 bottom-0 grid size-11 cursor-pointer place-items-center rounded-md text-muted-foreground"
          >
            <Ojo aria-hidden className="size-5" />
          </button>
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit"  disabled={enviando}>
          {enviando ? 'Ingresando…' : 'Ingresar'}
        </Button>
      </form>
    </main>
  )
}
