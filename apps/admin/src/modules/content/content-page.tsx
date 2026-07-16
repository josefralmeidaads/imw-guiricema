import { Breadcrumbs } from '../../components/breadcrumbs'
import { CarouselSection } from './components/carousel-section'
import { CommentModerationSection } from './components/comment-moderation-section'
import { ContactMessagesSection } from './components/contact-messages-section'
import { MinistriesSection } from './components/ministries-section'
import { PostsSection } from './components/posts-section'
import { useCarouselImages } from './hooks/use-carousel-images'
import { useMinistries } from './hooks/use-ministries'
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
 *
 * `CommentModerationSection` (ver specs/comment-moderation-admin.md) é a
 * terceira seção empilhada — mesmo padrão de `PostsSection`/
 * `CarouselSection`, cada uma com seu próprio hook de dados. Reaproveita
 * `posts` (já buscado acima) só para casar `postId` com o título do post,
 * sem precisar de uma terceira chamada a `GET /admin/posts`.
 *
 * `ContactMessagesSection` (ver specs/site-contact-form.md) é a quarta
 * seção, abaixo da moderação de comentários — inbox do formulário público
 * "Planeje sua visita". Não recebe `posts`: mensagens de contato não se
 * relacionam a nenhum post, diferente de comentários.
 *
 * `MinistriesSection` (ver specs/site-v2-content-expansion.md, Fase 2) é a
 * quinta seção — cadastro próprio, sem relação com posts/carousel.
 */
export function ContentPage() {
  const posts = usePosts()
  const carousel = useCarouselImages()
  const ministries = useMinistries()

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs
        items={[{ label: 'Painel', href: '/' }, { label: 'Conteúdo' }]}
      />
      <PostsSection posts={posts} />
      <CarouselSection carousel={carousel} posts={posts} />
      <MinistriesSection ministries={ministries} />
      <CommentModerationSection posts={posts} />
      <ContactMessagesSection />
    </div>
  )
}
