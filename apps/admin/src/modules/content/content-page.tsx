import { Breadcrumbs } from '../../components/breadcrumbs'
import { AgendaSection } from './components/agenda-section'
import { BibleVersionSection } from './components/bible-version-section'
import { CarouselSection } from './components/carousel-section'
import { CommentModerationSection } from './components/comment-moderation-section'
import { ContactMessagesSection } from './components/contact-messages-section'
import { DevotionalsSection } from './components/devotionals-section'
import { FeaturedSlidesSection } from './components/featured-slides-section'
import { GceuSection } from './components/gceu-section'
import { MinistriesSection } from './components/ministries-section'
import { NoticiasSection } from './components/news-section'
import { PostFormSheet } from './components/post-form-sheet'
import { useBibleVersionSetting } from './hooks/use-bible-version-setting'
import { useCarouselImages } from './hooks/use-carousel-images'
import { useDevotionals } from './hooks/use-devotionals'
import { useFeaturedSlides } from './hooks/use-featured-slides'
import { useGceuLetters } from './hooks/use-gceu-letters'
import { useMinistries } from './hooks/use-ministries'
import { usePosts } from './hooks/use-posts'

/**
 * `/conteudo` — Notícias, Agenda, Ministérios, Carousel da home, moderação
 * de comentários e mensagens de contato (ver docs/admin-conteudo-imw.html e
 * src/modules/content/CLAUDE.md).
 *
 * `usePosts()` é chamado uma única vez aqui (não dentro de cada seção)
 * porque `NoticiasSection`/`AgendaSection`/`CarouselSection` (post vinculado)
 * /`CommentModerationSection` (casar postId com título) todas dependem da
 * mesma lista — evita chamadas duplicadas a `GET /admin/posts`.
 *
 * `NoticiasSection` (`type: 'news'`) e `AgendaSection` (`type: 'event'`) —
 * ver specs/site-v2-content-expansion.md, Fase 3 — eram uma única seção
 * (`PostsSection`) com um seletor "Tipo de conteúdo" dentro do formulário.
 * Agora são duas seções independentes que compartilham o MESMO
 * `PostFormSheet` (montado uma única vez aqui, não dentro de cada seção —
 * senão duas instâncias do Sheet disputariam o mesmo estado global de
 * abertura em `useContentUiStore`).
 *
 * `Breadcrumbs` (Fase 5 do redesign shadcn.io) segue o mesmo padrão de
 * `financeiro-page.tsx`/`midia-schedule-page.tsx`: renderizado pelo CONTEÚDO
 * da página, não pelo `DashboardLayout`.
 *
 * `MinistriesSection` (ver specs/site-v2-content-expansion.md, Fase 2) —
 * cadastro próprio, sem relação com posts/carousel.
 *
 * `FeaturedSlidesSection` (ver specs/site-v2-content-expansion.md, Fase 4)
 * — cadastro do carrossel cinematográfico "Experiência IMW", cadastro
 * próprio, sem relação com `CarouselSection` (que virou "Galeria da home",
 * a faixa simples de fotos — os dois eram confundidos antes).
 *
 * `DevotionalsSection` (ver specs/site-v2-content-expansion.md, Fase 5a) —
 * cadastro próprio dos versículos/reflexões sorteados no card "Mensagens"
 * do mini-widget da seção "Nossa essência" (a montar no site nas próximas
 * fases).
 *
 * `GceuSection` (ver specs/site-v2-content-expansion.md, Fase 5b) —
 * cadastro próprio das cartas Gceu (Word/PDF), com envio por WhatsApp
 * (canal alternativo, whatsapp-web.js). Sem relação com posts/carousel.
 *
 * `BibleVersionSection` (ver specs/devocional-versiculo-do-dia.md) — config
 * global de 1 linha (não uma lista), versão da Bíblia usada pelo card
 * "Devocional do dia" do site quando não há devocional cadastrado.
 */
export function ContentPage() {
  const posts = usePosts()
  const carousel = useCarouselImages()
  const ministries = useMinistries()
  const featuredSlides = useFeaturedSlides()
  const devotionals = useDevotionals()
  const bibleVersionSetting = useBibleVersionSetting()
  const gceuLetters = useGceuLetters()

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs
        items={[{ label: 'Painel', href: '/' }, { label: 'Conteúdo' }]}
      />
      <NoticiasSection posts={posts} />
      <AgendaSection posts={posts} />
      <PostFormSheet
        createPost={posts.createPost}
        updatePost={posts.updatePost}
        publishPost={posts.publishPost}
      />
      <FeaturedSlidesSection featuredSlides={featuredSlides} />
      <CarouselSection carousel={carousel} posts={posts} />
      <MinistriesSection ministries={ministries} />
      <DevotionalsSection devotionals={devotionals} />
      <BibleVersionSection bibleVersionSetting={bibleVersionSetting} />
      <GceuSection gceuLetters={gceuLetters} />
      <CommentModerationSection posts={posts} />
      <ContactMessagesSection />
    </div>
  )
}
