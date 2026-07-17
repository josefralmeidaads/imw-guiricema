import type { BibleVersion } from '@imw/shared'
import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useState } from 'react'

import { fetchBibleVersionSetting, updateBibleVersionSetting } from '../api'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseBibleVersionSettingResult {
  bibleVersion: BibleVersion | null
  status: FetchStatus
  reload: () => void
  updateVersion: (version: BibleVersion) => Promise<void>
}

/** Config global de 1 linha (sem lista/create/delete), consumida pelo card
 * "Devocional do dia" do site — ver specs/devocional-versiculo-do-dia.md. */
export function useBibleVersionSetting(): UseBibleVersionSettingResult {
  const [bibleVersion, setBibleVersion] = useState<BibleVersion | null>(null)
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    fetchBibleVersionSetting()
      .then((data) => {
        setBibleVersion(data.bibleVersion)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const updateVersion = useCallback(
    async (version: BibleVersion): Promise<void> => {
      const previous = bibleVersion
      setBibleVersion(version)
      try {
        await updateBibleVersionSetting({ bibleVersion: version })
        toast({
          title: 'Versão da Bíblia atualizada',
          description: 'O versículo do dia passa a usar essa versão.',
        })
      } catch {
        setBibleVersion(previous)
        toast({
          variant: 'destructive',
          title: 'Erro ao salvar a versão da Bíblia',
          description: 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('update-bible-version-failed')
      }
    },
    [bibleVersion],
  )

  return { bibleVersion, status, reload, updateVersion }
}
