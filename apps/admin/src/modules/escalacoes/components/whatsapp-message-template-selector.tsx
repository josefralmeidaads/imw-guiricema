import { Button, cn, Label, Textarea } from '@imw/ui-kit'
import { FileText, PenLine } from 'lucide-react'

/** Limite do corpo de uma mensagem de texto do WhatsApp — mesmo número de
 *  `whatsAppCustomMessageSchema` (packages/shared). Repetido aqui só pro
 *  contador visual; a validação de verdade continua sendo a do Zod
 *  compartilhado, no submit. */
const MAX_LENGTH = 4096

export type WhatsAppMessageTemplateChoice = 'default' | 'custom'

export interface WhatsAppMessageTemplateSelectorProps {
  choice: WhatsAppMessageTemplateChoice
  onChoiceChange: (choice: WhatsAppMessageTemplateChoice) => void
  customMessage: string
  onCustomMessageChange: (message: string) => void
  /** Prévia do template pronto do backend pro modo escolhido — mostrada
   *  como texto de apoio quando `choice === 'default'`, pra quem envia
   *  saber o que sai sem ter que mandar pra si mesmo antes. Aproximação
   *  fiel do texto real; a saudação por hora/gênero é resolvida no backend
   *  no momento do envio, então aqui aparece genérica. */
  defaultPreview: string
}

/**
 * "Usar o template pronto" vs. "Escrever a mensagem agora" — compartilhado
 * pelos diálogos de envio de Mídia e de Louvor, nos dois canais (ver
 * `whatsAppCustomMessageSchema` em packages/shared e
 * `specs/escalacoes-whatsapp-notificacao.md`, "Template da mensagem").
 *
 * O anexo (PDF individual, PDF/planilha consolidado) NUNCA é afetado por
 * esta escolha — ela troca só o corpo do texto. Escrevendo à mão, a
 * saudação automática por hora/gênero ("Bom dia, minha querida!") não é
 * aplicada: quem escreveu decide como cumprimentar, e concatenar as duas
 * coisas geraria mensagens com duas saudações coladas.
 */
export function WhatsAppMessageTemplateSelector({
  choice,
  onChoiceChange,
  customMessage,
  onCustomMessageChange,
  defaultPreview,
}: WhatsAppMessageTemplateSelectorProps) {
  const options: {
    value: WhatsAppMessageTemplateChoice
    label: string
    description: string
    icon: typeof FileText
  }[] = [
    {
      value: 'default',
      label: 'Template pronto',
      description: 'Texto padrão da igreja, com saudação automática.',
      icon: FileText,
    },
    {
      value: 'custom',
      label: 'Escrever agora',
      description: 'Você digita o texto que vai junto com o anexo.',
      icon: PenLine,
    },
  ]

  return (
    <div className="flex flex-col gap-3">
      <Label>Mensagem</Label>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {options.map((option) => {
          const Icon = option.icon
          const active = choice === option.value
          return (
            <Button
              key={option.value}
              type="button"
              variant="outline"
              aria-pressed={active}
              onClick={() => onChoiceChange(option.value)}
              className={cn(
                'h-auto flex-col items-start gap-2 rounded-xl border px-5 py-4 text-left font-normal transition-colors',
                active
                  ? 'border-info/50 bg-info/10 text-ink'
                  : 'border-border bg-surface text-ink hover:bg-subtle',
              )}
            >
              <span className="flex items-center gap-2 text-base font-semibold">
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                {option.label}
              </span>
              <span className="text-sm text-muted">{option.description}</span>
            </Button>
          )
        })}
      </div>

      {choice === 'custom' ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="whatsapp-custom-message">Texto da mensagem</Label>
          <Textarea
            id="whatsapp-custom-message"
            rows={5}
            maxLength={MAX_LENGTH}
            value={customMessage}
            onChange={(event) => onCustomMessageChange(event.target.value)}
            placeholder="Ex.: Boa noite, família! Segue a escala deste mês, qualquer troca me avisem com antecedência."
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted">
              O anexo continua o mesmo — este texto substitui só a mensagem
              escrita, sem a saudação automática.
            </span>
            <span className="shrink-0 text-xs text-muted">
              {customMessage.trim().length}/{MAX_LENGTH}
            </span>
          </div>
        </div>
      ) : (
        <p className="rounded-lg border border-border bg-subtle px-3.5 py-2.5 text-sm text-muted">
          {defaultPreview}
        </p>
      )}
    </div>
  )
}

/** O botão "Continuar"/"Enviar" só libera com texto de verdade quando a
 *  opção é "escrever agora" — mesma regra do `.min(1)` de
 *  `whatsAppCustomMessageSchema` depois do `.trim()`, pra o usuário não
 *  descobrir isso só no 400 do backend. */
export function isValidTemplateChoice(
  choice: WhatsAppMessageTemplateChoice,
  customMessage: string,
): boolean {
  return choice === 'default' || customMessage.trim().length > 0
}
