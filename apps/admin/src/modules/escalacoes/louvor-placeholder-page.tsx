import { Card, EmptyState } from '@imw/ui-kit'
import { Mic2 } from 'lucide-react'

/**
 * `/escalacoes/louvor` — placeholder. Louvor (Vocal) e o role `user_louvor`
 * ainda não existem (ver specs/escalacoes-midia-rodizio.md, "Fora de
 * escopo"); esta tela não faz nenhuma chamada de API.
 */
export default function LouvorPlaceholderPage() {
  return (
    <Card>
      <EmptyState
        icon={Mic2}
        title="Escala de Louvor em breve"
        description="A escala de rodízio para Louvor (Vocal) ainda não foi implementada — volte em breve."
      />
    </Card>
  )
}
