import {
  type CreateContactMessageDto,
  createContactMessageSchema,
} from '@imw/shared'
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  Textarea,
} from '@imw/ui-kit'
import axios from 'axios'
import { type FormEvent, useState } from 'react'

import { apiClient } from '../lib/api-client'
import { PILL_PRIMARY } from '../lib/button-styles'
import { useContactModalStore } from '../store/contact-modal.store'

type SubmitStatus = 'idle' | 'submitting' | 'success' | 'error'

const INITIAL_FORM: CreateContactMessageDto = {
  name: '',
  email: '',
  message: '',
}

/**
 * Modal "Planeje sua visita" — Dialog do `@imw/ui-kit`, aberto a partir de
 * qualquer CTA da página via `useContactModalStore` (header, hero, cultos,
 * sobre, cta-panel, footer). Grava de verdade em `POST /contact` (ver
 * specs/site-contact-form.md) — NUNCA finge sucesso sem escrita real, ao
 * contrário do próprio JS do mockup (`document.getElementById('success')
 * .style.display='block'` incondicional no submit — exatamente o padrão que
 * a tarefa pediu para não replicar). Máquina de estados idle → submitting →
 * success/error espelha `post-engagement-modal.tsx`.
 */
export function ContactModal() {
  const isOpen = useContactModalStore((state) => state.isOpen)
  const close = useContactModalStore((state) => state.close)

  const [form, setForm] = useState<CreateContactMessageDto>(INITIAL_FORM)
  const [status, setStatus] = useState<SubmitStatus>('idle')
  const [message, setMessage] = useState<string | null>(null)

  function resetAndClose() {
    setForm(INITIAL_FORM)
    setStatus('idle')
    setMessage(null)
    close()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const parsed = createContactMessageSchema.safeParse(form)
    if (!parsed.success) {
      setStatus('error')
      setMessage(
        parsed.error.issues[0]?.message ??
          'Verifique os campos e tente novamente.',
      )
      return
    }

    setStatus('submitting')
    setMessage(null)

    try {
      await apiClient.post('/contact', parsed.data)
      setStatus('success')
      setMessage('Mensagem enviada! Nossa equipe entrará em contato em breve.')
      setForm(INITIAL_FORM)
    } catch (error) {
      setStatus('error')
      if (axios.isAxiosError(error) && error.response?.status === 429) {
        setMessage(
          'Muitas mensagens enviadas, tente novamente em alguns minutos.',
        )
      } else {
        setMessage(
          'Não foi possível enviar sua mensagem agora. Tente novamente em instantes.',
        )
      }
    }
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) resetAndClose()
      }}
    >
      <DialogContent className="!max-w-[620px] !border-0 !bg-transparent !p-0 !shadow-none">
        <div className="glass rounded-[30px] p-9">
          <DialogHeader>
            <span className="eyebrow">Fale conosco</span>
            <DialogTitle className="!mt-2.5 !text-[2.4rem] !font-black !leading-[1.05] !text-ink">
              Planeje sua visita
            </DialogTitle>
          </DialogHeader>
          <p className="section-copy !mt-2.5 !text-[0.95rem]">
            Conte um pouco sobre você — nossa equipe responde com horários,
            endereço e o que esperar na sua primeira visita.
          </p>

          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="mt-6 grid gap-3.5"
          >
            <Input
              required
              placeholder="Seu nome"
              aria-label="Seu nome"
              value={form.name}
              maxLength={120}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, name: event.target.value }))
              }
              className="!h-auto !rounded-2xl !px-[18px] !py-4"
            />
            <Input
              required
              type="email"
              placeholder="Seu e-mail"
              aria-label="Seu e-mail"
              value={form.email}
              maxLength={200}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, email: event.target.value }))
              }
              className="!h-auto !rounded-2xl !px-[18px] !py-4"
            />
            <Textarea
              required
              placeholder="Como podemos ajudar?"
              aria-label="Mensagem"
              value={form.message}
              maxLength={2000}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, message: event.target.value }))
              }
              className="!min-h-[130px] !rounded-2xl !px-[18px] !py-4"
            />

            {message ? (
              <p
                role="status"
                className={
                  status === 'success'
                    ? 'rounded-2xl border border-[rgba(104,220,154,.28)] bg-[rgba(104,220,154,.11)] px-4 py-3.5 text-sm text-[#bdffd7]'
                    : 'text-sm text-terracotta'
                }
              >
                {message}
              </p>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              className={`${PILL_PRIMARY} mt-1 self-start`}
              disabled={status === 'submitting'}
            >
              {status === 'submitting' ? 'Enviando…' : 'Enviar mensagem'}
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  )
}
