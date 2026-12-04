import { SearchX } from 'lucide-react'
import { LinkButton } from '@/ui/Button'
import { EmptyState } from '@/ui/misc'

export function NoEncontrada() {
  return (
    <main id="contenido" className="mx-auto max-w-xl px-4 py-16">
      <EmptyState
        icon={<SearchX size={28} />}
        title="No encontramos esta página"
        description="La natillera que buscas pudo haber sido eliminada o el enlace es incorrecto."
        action={
          <LinkButton to="/" variant="primary">
            Ir a mis natilleras
          </LinkButton>
        }
      />
    </main>
  )
}
