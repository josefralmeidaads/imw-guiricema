import { configureStore } from '@reduxjs/toolkit'
import {
  type TypedUseSelectorHook,
  useDispatch,
  useSelector,
} from 'react-redux'

import { importJobsReducer } from '../modules/financeiro/store/import-jobs.slice'

/**
 * Store Redux raiz do admin — primeira vez que é montado de verdade (ver
 * apps/admin/CLAUDE.md, "Gerenciamento de estado"). Só existe para estado de
 * DOMÍNIO compartilhado entre componentes distantes que se beneficia de
 * DevTools (hoje: a fila de import financeiro, que pode ter mais de um job
 * rodando ao mesmo tempo e é atualizada por eventos assíncronos de WebSocket
 * chegando fora do fluxo de clique do usuário). Zustand continua sendo usado
 * para estado de UI local dentro de cada módulo — não migrar isso pra cá.
 */
export const store = configureStore({
  reducer: {
    importJobs: importJobsReducer,
  },
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch

/** Hooks tipados — usar estes em vez de `useDispatch`/`useSelector` crus em todo o app (padrão oficial do Redux Toolkit + TS). */
export const useAppDispatch: () => AppDispatch = useDispatch
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector
