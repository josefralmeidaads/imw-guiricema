import { Eye, EyeOff, Lock } from 'lucide-react'
import { forwardRef, type InputHTMLAttributes, useState } from 'react'

import { AuthInput } from './input'

export interface AuthPasswordInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type'
> {}

/** Campo de senha com botão de mostrar/ocultar embutido — compartilhado entre LoginPage e RegisterPage. */
export const AuthPasswordInput = forwardRef<
  HTMLInputElement,
  AuthPasswordInputProps
>((props, ref) => {
  const [visible, setVisible] = useState(false)

  return (
    <AuthInput
      ref={ref}
      type={visible ? 'text' : 'password'}
      icon={<Lock size={16} strokeWidth={1.75} aria-hidden="true" />}
      rightSlot={
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          className="text-white/40 transition-colors hover:text-white/70"
          aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
        >
          {visible ? (
            <EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      }
      {...props}
    />
  )
})
AuthPasswordInput.displayName = 'AuthPasswordInput'
