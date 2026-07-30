import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CreatePostDto,
  createPostSchema,
  type PostEventCategory,
  type PostStatus,
  type PublishPostDto,
  type UpdatePostDto,
} from '@imw/shared'
import {
  Button,
  Card,
  Dropzone,
  Input,
  Label,
  SectionCardHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Textarea,
} from '@imw/ui-kit'
import { FileText, Globe } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { DatePicker } from '../../../components/date-picker'
import { uploadImageRequest } from '../api'
import { useContentUiStore } from '../store'
import type { PostDto } from '../types'

/**
 * `modules/content` ainda não tem um `MODULE_ACCENT_COLOR` próprio (ver
 * `apps/admin/src/modules/escalacoes/lib/colors.ts` para o precedente) — os
 * dois hex abaixo são escolhas novas desta fase (5.4 do redesign shadcn.io),
 * na mesma família de cores "planas" já usada em
 * `modules/financeiro/lib/category-colors.ts` (teal/roxo), só para dar
 * identidade visual às duas seções do formulário sem reintroduzir os tons já
 * carregados de significado semântico pelos badges deste módulo (azul =
 * Evento, âmbar = Notícia, verde = Publicado — ver `post-badges.tsx`).
 * `CarouselFormSheet` reaproveita os MESMOS dois hex (mídia = teal,
 * publicação/vínculo com o site = roxo) para manter os dois Sheets do módulo
 * consistentes entre si.
 */
const CONTENT_ACCENT_COLOR = '#0D9488'
const PUBLICATION_ACCENT_COLOR = '#7C3AED'

const EVENT_CATEGORY_OPTIONS: { value: PostEventCategory; label: string }[] = [
  { value: 'culto', label: 'Culto' },
  { value: 'encontro', label: 'Encontro' },
  { value: 'conferencia', label: 'Conferência' },
  { value: 'bazar', label: 'Bazar' },
  { value: 'escola-biblica', label: 'Escola bíblica' },
  { value: 'outro', label: 'Outro' },
]

function buildDefaultValues(post: PostDto | null): CreatePostDto {
  if (!post) {
    return {
      type: 'news',
      title: '',
      subtitle: '',
      description: '',
      // null (não ''): coverImageUrl é `.nullable()` no schema, e o Dropzone
      // não interage bem com uma string vazia como "nenhuma imagem ainda" —
      // o upload preenche este campo com uma URL de verdade ou ele fica null.
      coverImageUrl: null,
      eventDate: null,
      eventLocation: '',
      eventCategory: null,
    }
  }
  return {
    type: post.type,
    title: post.title,
    subtitle: post.subtitle ?? '',
    description: post.description,
    coverImageUrl: post.coverImageUrl ?? null,
    eventDate: post.eventDate ? new Date(post.eventDate) : null,
    eventLocation: post.eventLocation ?? '',
    eventCategory: post.eventCategory,
  }
}

interface PostFormSheetProps {
  createPost: (payload: CreatePostDto) => Promise<PostDto>
  updatePost: (id: string, payload: UpdatePostDto) => Promise<PostDto>
  publishPost: (id: string, payload: PublishPostDto) => Promise<PostDto>
}

/**
 * Painel lateral de criar/editar post — compartilhado por `NoticiasSection`
 * (type: 'news') e `AgendaSection` (type: 'event'), cada uma abrindo com seu
 * próprio tipo já fixado via `openCreatePost(type)` (ver store.ts) — sem
 * seletor de "Tipo de conteúdo" no formulário (era isso que deixava o
 * cadastro confuso, ver specs/site-v2-content-expansion.md, Fase 3). Os
 * campos de evento (data/local/categoria) só aparecem quando o tipo fixado
 * é 'event'.
 *
 * "Salvar alterações" sempre chama `PATCH /posts/:id` (nunca manda `status`
 * nesse body) e, só se o Status mudou em relação ao valor original, chama
 * TAMBÉM (depois, em sequência) `PATCH /posts/:id/publish`. Post novo nunca
 * tem esse segundo passo — nasce sempre `draft`, então o campo Status nem
 * aparece ao criar.
 */
export function PostFormSheet({
  createPost,
  updatePost,
  publishPost,
}: PostFormSheetProps) {
  const open = useContentUiStore((state) => state.postSheet.open)
  const editingPost = useContentUiStore((state) => state.postSheet.post)
  const sheetType = useContentUiStore((state) => state.postSheet.type)
  const closePostSheet = useContentUiStore((state) => state.closePostSheet)

  const mode = editingPost ? 'edit' : 'create'
  const isEvent = sheetType === 'event'

  // Status é rastreado fora do react-hook-form de propósito: não faz parte de
  // createPostSchema/updatePostSchema (são dois endpoints diferentes por
  // design, ver comentário acima), então misturá-lo ao formulário validado
  // por zodResolver só criaria um campo "fantasma" que o schema descartaria
  // silenciosamente ao fazer parse.
  const [statusValue, setStatusValue] = useState<PostStatus>('draft')

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreatePostDto>({
    resolver: zodResolver(createPostSchema),
    defaultValues: buildDefaultValues(null),
  })

  useEffect(() => {
    if (!open) return
    const defaults = buildDefaultValues(editingPost)
    reset({
      ...defaults,
      type: sheetType,
      // Evento sempre nasce com uma categoria válida (nunca null) — evita
      // forçar o Select a lidar com "nenhuma selecionada" e cobre o caso de
      // editar um evento antigo (cadastrado antes desta coluna existir, ver
      // migration 1700000000020-AddEventCategoryToPost).
      eventCategory:
        defaults.eventCategory ?? (sheetType === 'event' ? 'culto' : null),
    })
    setStatusValue(editingPost?.status ?? 'draft')
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só precisa re-sincronizar quando o Sheet abre ou o alvo muda
  }, [open, editingPost, sheetType])

  const onSubmit = handleSubmit(async (data) => {
    try {
      if (mode === 'create') {
        await createPost(data)
      } else if (editingPost) {
        await updatePost(editingPost.id, data)
        if (statusValue !== editingPost.status) {
          await publishPost(editingPost.id, { status: statusValue })
        }
      }
      closePostSheet()
    } catch {
      // Erro já notificado via toast dentro do hook de mutação — mantém o
      // Sheet aberto para o usuário corrigir e tentar de novo.
    }
  })

  const sheetTitle = isEvent
    ? mode === 'create'
      ? 'Novo evento'
      : 'Editar evento'
    : mode === 'create'
      ? 'Nova notícia'
      : 'Editar notícia'

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) closePostSheet()
      }}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{sheetTitle}</SheetTitle>
          <SheetDescription>
            As alterações são publicadas imediatamente no site.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={onSubmit}
          noValidate
          className="flex flex-1 flex-col gap-6 overflow-y-auto pr-1"
        >
          <Card className="group rounded-xl border-border bg-subtle shadow-sm">
            <SectionCardHeader
              icon={FileText}
              accentColor={CONTENT_ACCENT_COLOR}
              title="Conteúdo"
              description="Título e texto exibidos no site público."
            />
            <div className="flex flex-col gap-4 p-4 pt-0">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="post-title">Título</Label>
                <Input id="post-title" {...register('title')} />
                {errors.title ? (
                  <p className="text-sm text-danger">{errors.title.message}</p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="post-subtitle">Subtítulo</Label>
                <Input
                  id="post-subtitle"
                  {...register('subtitle', {
                    setValueAs: (v: string) => (v.trim() === '' ? null : v),
                  })}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="post-description">Descrição</Label>
                <Textarea
                  id="post-description"
                  rows={4}
                  {...register('description')}
                />
                {errors.description ? (
                  <p className="text-sm text-danger">
                    {errors.description.message}
                  </p>
                ) : null}
              </div>
            </div>
          </Card>

          <Card className="group rounded-xl border-border bg-subtle shadow-sm">
            <SectionCardHeader
              icon={Globe}
              accentColor={PUBLICATION_ACCENT_COLOR}
              title="Publicação"
              description={
                isEvent
                  ? 'Categoria, data, local, imagem de capa e status do evento na Agenda.'
                  : 'Imagem de capa e status da notícia.'
              }
            />
            <div className="flex flex-col gap-4 p-4 pt-0">
              {isEvent ? (
                <>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="post-event-category">Categoria</Label>
                    <Controller
                      control={control}
                      name="eventCategory"
                      render={({ field }) => (
                        <Select
                          value={field.value ?? 'outro'}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger id="post-event-category">
                            <SelectValue placeholder="Selecione uma categoria" />
                          </SelectTrigger>
                          <SelectContent>
                            {EVENT_CATEGORY_OPTIONS.map((option) => (
                              <SelectItem
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>

                  <div className="flex gap-3">
                    <div className="flex flex-1 flex-col gap-1.5">
                      <Label htmlFor="post-event-date">Data</Label>
                      <Controller
                        control={control}
                        name="eventDate"
                        render={({ field }) => (
                          <DatePicker
                            id="post-event-date"
                            value={field.value ?? undefined}
                            onChange={(date) => field.onChange(date ?? null)}
                          />
                        )}
                      />
                    </div>
                    <div className="flex flex-1 flex-col gap-1.5">
                      <Label htmlFor="post-event-location">Local</Label>
                      <Input
                        id="post-event-location"
                        {...register('eventLocation', {
                          setValueAs: (v: string) =>
                            v.trim() === '' ? null : v,
                        })}
                      />
                    </div>
                  </div>
                  {errors.eventDate ? (
                    <p className="text-sm text-danger">
                      {errors.eventDate.message}
                    </p>
                  ) : null}
                </>
              ) : null}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="post-cover">Imagem de capa</Label>
                <Controller
                  control={control}
                  name="coverImageUrl"
                  render={({ field }) => (
                    <Dropzone
                      id="post-cover"
                      value={field.value ?? null}
                      onUpload={async (file) => {
                        const { url } = await uploadImageRequest(file)
                        field.onChange(url)
                        return url
                      }}
                    />
                  )}
                />
                {errors.coverImageUrl ? (
                  <p className="text-sm text-danger">
                    {errors.coverImageUrl.message}
                  </p>
                ) : null}
              </div>

              {mode === 'edit' ? (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="post-status">Status</Label>
                  <Select
                    value={statusValue}
                    onValueChange={(value) =>
                      setStatusValue(value as PostStatus)
                    }
                  >
                    <SelectTrigger id="post-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="published">Publicado</SelectItem>
                      <SelectItem value="draft">Rascunho</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
            </div>
          </Card>

          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={closePostSheet}
              className="flex-1"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="dark"
              className="flex-1"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Salvando…' : 'Salvar alterações'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
