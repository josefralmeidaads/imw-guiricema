import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CreatePostDto,
  createPostSchema,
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

const DEFAULT_VALUES: CreatePostDto = {
  type: 'news',
  title: '',
  subtitle: '',
  description: '',
  // null (não ''): coverImageUrl é `.nullable()` no schema, e o Dropzone não
  // interage bem com uma string vazia como "nenhuma imagem ainda" — o
  // upload preenche este campo com uma URL de verdade ou ele fica null.
  coverImageUrl: null,
  eventDate: null,
  eventLocation: '',
}

function toFormValues(post: PostDto): CreatePostDto {
  return {
    type: post.type,
    title: post.title,
    subtitle: post.subtitle ?? '',
    description: post.description,
    coverImageUrl: post.coverImageUrl ?? null,
    eventDate: post.eventDate ? new Date(post.eventDate) : null,
    eventLocation: post.eventLocation ?? '',
  }
}

interface PostFormSheetProps {
  createPost: (payload: CreatePostDto) => Promise<PostDto>
  updatePost: (id: string, payload: UpdatePostDto) => Promise<PostDto>
  publishPost: (id: string, payload: PublishPostDto) => Promise<PostDto>
}

/**
 * Painel lateral de criar/editar post. Ver decisão de design em
 * apps/admin/src/modules/content/CLAUDE.md e no spec: "Salvar alterações"
 * sempre chama `PATCH /posts/:id` (nunca manda `status` nesse body) e, só se
 * o Status mudou em relação ao valor original, chama TAMBÉM (depois, em
 * sequência) `PATCH /posts/:id/publish`. Post novo nunca tem esse segundo
 * passo — nasce sempre `draft`, então o campo Status nem aparece ao criar.
 */
export function PostFormSheet({
  createPost,
  updatePost,
  publishPost,
}: PostFormSheetProps) {
  const open = useContentUiStore((state) => state.postSheet.open)
  const editingPost = useContentUiStore((state) => state.postSheet.post)
  const closePostSheet = useContentUiStore((state) => state.closePostSheet)

  const mode = editingPost ? 'edit' : 'create'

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
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CreatePostDto>({
    resolver: zodResolver(createPostSchema),
    defaultValues: DEFAULT_VALUES,
  })

  const type = watch('type')

  useEffect(() => {
    if (!open) return
    reset(editingPost ? toFormValues(editingPost) : DEFAULT_VALUES)
    setStatusValue(editingPost?.status ?? 'draft')
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só precisa re-sincronizar quando o Sheet abre ou o alvo muda
  }, [open, editingPost])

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

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) closePostSheet()
      }}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            {mode === 'create' ? 'Novo post' : 'Editar post'}
          </SheetTitle>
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
              description="Tipo, título e texto exibidos no site público — mesma ordem da planilha de referência do módulo."
            />
            <div className="flex flex-col gap-4 p-4 pt-0">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="post-type">Tipo de conteúdo</Label>
                <Controller
                  control={control}
                  name="type"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="post-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="event">Evento</SelectItem>
                        <SelectItem value="news">Notícia</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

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
              description="Como e onde o conteúdo aparece no site — data/local (eventos), imagem de capa e status."
            />
            <div className="flex flex-col gap-4 p-4 pt-0">
              {type === 'event' ? (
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
                        setValueAs: (v: string) => (v.trim() === '' ? null : v),
                      })}
                    />
                  </div>
                </div>
              ) : null}
              {errors.eventDate ? (
                <p className="text-sm text-danger">
                  {errors.eventDate.message}
                </p>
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
