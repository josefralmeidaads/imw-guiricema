/**
 * Classes Tailwind que portam a forma dos botões do mockup (pílula,
 * min-height 52px, sombras específicas) por cima do `Button` de
 * `@imw/ui-kit` — nunca editado diretamente (ver
 * specs/site-mockup-fidelity-redesign.md). `cn()`/`twMerge` do componente
 * resolve os conflitos com as classes default (`rounded-sm`, padding etc.),
 * então só é preciso declarar aqui o que diverge do default.
 *
 * `PILL_PRIMARY` usa `variant="primary"` (bg-gold) do Button — o mockup usa
 * texto quase preto (`#16110a`) sobre o dourado, por isso o override
 * `!text-parchment` (ver tailwind.config.js: `parchment` foi recalibrado
 * para esse tom nesta paleta, exatamente pelo motivo documentado lá).
 * `PILL_SECONDARY` usa `variant="outline"` (bg-surface + border-border +
 * text-ink) do Button, que já bate com o `.button.secondary` "glass" do
 * mockup — variant="secondary" do Button (bg-terracotta) NÃO é usado aqui
 * porque não existe no mockup.
 */
export const PILL_PRIMARY =
  '!rounded-full !min-h-[52px] !px-[22px] !text-parchment gap-2.5 shadow-[0_15px_40px_rgba(247,201,107,.18),0_0_34px_rgba(247,201,107,.16)] hover:-translate-y-[3px] hover:scale-100'

export const PILL_SECONDARY =
  '!rounded-full !min-h-[52px] !px-[22px] gap-2.5 hover:-translate-y-[3px] hover:shadow-[0_10px_34px_rgba(124,183,255,.14),0_0_24px_rgba(255,255,255,.07)_inset] hover:border-gold/40'
