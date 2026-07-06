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
 */
export function ContentPage() {
  const posts = usePosts()
  const carousel = useCarouselImages()

  return (
    <div className="flex flex-col">
      <PostsSection posts={posts} />
      <CarouselSection carousel={carousel} posts={posts} />
    </div>
  )
}
