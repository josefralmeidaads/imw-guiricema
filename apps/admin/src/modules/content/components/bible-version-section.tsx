import type { BibleVersion } from '@imw/shared'
import {
  Card,
  ErrorFallback,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from '@imw/ui-kit'

import type { UseBibleVersionSettingResult } from '../hooks/use-bible-version-setting'

const BIBLE_VERSION_OPTIONS: { value: BibleVersion; label: string }[] = [
  { value: 'nvi', label: 'NVI — Nova Versão Internacional (português)' },
  { value: 'ra', label: 'RA — Almeida Revista e Atualizada (português)' },
  { value: 'acf', label: 'ACF — Almeida Corrigida Fiel (português)' },
  { value: 'apee', label: 'APEE — Almeida Século 21 (português)' },
  {
    value: 'ntlh',
    label: 'NTLH — Nova Tradução na Linguagem de Hoje (português)',
  },
  { value: 'kjv', label: 'KJV — King James Version (inglês)' },
  { value: 'bbe', label: 'BBE — Bible in Basic English (inglês)' },
  { value: 'rvr', label: 'RVR — Reina Valera (espanhol)' },
]

interface BibleVersionSectionProps {
  bibleVersionSetting: UseBibleVersionSettingResult
}

/**
 * Versão da Bíblia usada pelo card "Devocional do dia" (Versículo do dia) do
 * site público quando não há devocional cadastrado manualmente — ver
 * specs/devocional-versiculo-do-dia.md. NTLH não aparece na lista: nenhuma
 * API gratuita oferece essa versão, ela só existe como fallback estático.
 */
export function BibleVersionSection({
  bibleVersionSetting,
}: BibleVersionSectionProps) {
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold text-ink">Versículo do dia</h2>
        <p className="text-sm text-muted">
          Versão da Bíblia usada no card &ldquo;Devocional do dia&rdquo; do site
          público quando nenhum devocional está cadastrado.
        </p>
      </div>

      <Card className="p-4">
        {bibleVersionSetting.status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar a versão da Bíblia"
            description="Ocorreu um erro ao buscar a configuração. Tente novamente."
            onRetry={bibleVersionSetting.reload}
          />
        ) : bibleVersionSetting.status === 'loading' ||
          bibleVersionSetting.bibleVersion === null ? (
          <Skeleton className="h-10 w-72" />
        ) : (
          <Select
            value={bibleVersionSetting.bibleVersion}
            onValueChange={(value) =>
              void bibleVersionSetting.updateVersion(value as BibleVersion)
            }
          >
            <SelectTrigger id="bible-version" className="w-full sm:w-72">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BIBLE_VERSION_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Card>
    </section>
  )
}
