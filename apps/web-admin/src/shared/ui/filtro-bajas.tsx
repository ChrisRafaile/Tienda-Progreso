export function FiltroBajas({ marcado, onCambio }: { marcado: boolean; onCambio: (marcado: boolean) => void }) {
  return (
    <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-md border border-input bg-surface px-3 text-sm text-foreground transition-colors duration-150 hover:bg-elevated motion-reduce:transition-none">
      <input type="checkbox" checked={marcado} onChange={(e) => onCambio(e.target.checked)} className="size-4 accent-primary" />
      Incluir dados de baja
    </label>
  )
}
