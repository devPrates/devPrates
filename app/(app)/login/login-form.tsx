'use client'

import { useActionState } from 'react'
import { signIn } from '../_actions/auth'
import { Button, Field, FormError } from '../_components/ui'

export function LoginForm({ notice }: { notice?: string }) {
  const [state, action, pending] = useActionState(signIn, null)

  return (
    <form action={action} className="grid gap-4">
      <Field
        id="email"
        label="E-mail"
        type="email"
        autoComplete="email"
        required
        autoFocus
        disabled={pending}
      />
      <Field
        id="password"
        label="Senha"
        type="password"
        autoComplete="current-password"
        required
        disabled={pending}
      />
      {state?.intruder ? (
        <div className="grid gap-2 rounded-md border border-red-900/70 bg-red-950/40 px-3 py-3 text-sm text-red-300">
          <p className="font-semibold">🚨 {state.error}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs text-red-300/80">
            <dt>IP</dt>
            <dd className="font-mono">{state.intruder.ip ?? 'desconhecido'}</dd>
            <dt>Local</dt>
            <dd>
              {[state.intruder.city, state.intruder.region, state.intruder.country]
                .filter(Boolean)
                .join(', ') || 'desconhecido'}
            </dd>
          </dl>
          <p className="text-xs text-red-300/60">Esta tentativa foi registrada.</p>
        </div>
      ) : (
        <FormError message={state?.error ?? notice} />
      )}
      <Button type="submit" disabled={pending} className="mt-2 w-full">
        {pending ? 'Entrando…' : 'Entrar'}
      </Button>
    </form>
  )
}
