import { Breadcrumbs } from '../../components/breadcrumbs'
import { CarouselSection } from './components/carousel-section'
import { PostsSection } from './components/posts-section'
import { useCarouselImages } from './hooks/use-carousel-images'
import { usePosts } from './hooks/use-posts'

/**
 * `/conteudo` — Notícias & Eventos + Carousel da home (ver
 * docs/admin-conteudo-imw.html e src/modules/content/CLAUDE.md).
 *
 * `usePosts()` é chamado uma única vez aqui (não dentro de cada seção) porque
 * o `CarouselSection` também precisa da lista de posts publicados para o
 * campo "Post vinculado" do formulário — evita um segundo `GET /admin/posts`
 * duplicado.
 *
 * `Breadcrumbs` (Fase 5 do redesign shadcn.io) segue o mesmo padrão de
 * `financeiro-page.tsx`/`midia-schedule-page.tsx`: renderizado pelo CONTEÚDO
 * da página, não pelo `DashboardLayout`.
 */
export function ContentPage() {
  const posts = usePosts()
  const carousel = useCarouselImages()

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs
        items={[{ label: 'Painel', href: '/' }, { label: 'Conteúdo' }]}
      />
      <PostsSection posts={posts} />
      <CarouselSection carousel={carousel} posts={posts} />
    </div>
  )
}
