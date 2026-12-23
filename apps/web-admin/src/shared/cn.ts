import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** El `cn` de shadcn/ui: une clases y deja ganar a la última que choque. */
export function cn(...clases: ClassValue[]): string {
  return twMerge(clsx(clases))
}
