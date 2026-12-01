import type { ReactNode } from 'react'
import { Card } from '../../../_components/ui'

// Peças visuais do portfólio, no tema zinc da área restrita.

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">Portfólio</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-zinc-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <Card className="px-6 py-12 text-center text-sm text-zinc-500">{children}</Card>
}

// Seção de um formulário grande (página inicial, projeto, currículo).
export function FormSection({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <Card className="grid gap-5 p-5">
      <div>
        <h2 className="font-semibold text-zinc-100">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-zinc-500">{description}</p>}
      </div>
      {children}
    </Card>
  )
}

// Erro ao falar com o Hygraph numa leitura: mostra em vez de quebrar a tela.
export function LoadError({ error }: { error: unknown }) {
  console.error('[portfolio]', error)
  return (
    <EmptyState>
      Não foi possível carregar do Hygraph agora. Recarregue a página em alguns segundos.
    </EmptyState>
  )
}
