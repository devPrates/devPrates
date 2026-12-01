'use client'

// Casca dos formulários em diálogo do portfólio (tecnologia, curso, rede
// social, experiência) e a confirmação de exclusão.
import { type FormEvent, type ReactNode, useState, useTransition } from 'react'
import { Dialog, ErrorBox, FormBody, FormFooter, FormHeader } from '../../../_components/forms'
import * as actions from '../_actions'
import type { ActionResult, Deletable } from '../_actions'

export function FormShell({
  title,
  description,
  onClose,
  valid,
  missing,
  submitLabel,
  save,
  danger,
  children,
}: {
  title: string
  description: string
  onClose: () => void
  valid: boolean
  missing?: string
  submitLabel: string
  save: () => Promise<ActionResult<unknown>>
  danger?: boolean
  children?: ReactNode
}) {
  const [error, setError] = useState('')
  const [pending, start] = useTransition()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid || pending) return
    setError('')
    start(async () => {
      try {
        const result = await save()
        if (!result.ok) setError(result.error)
        else onClose()
      } catch {
        setError('Sem resposta do servidor. Confira se salvou antes de tentar de novo.')
      }
    })
  }
  return (
    <form onSubmit={submit}>
      <FormHeader title={title} description={description} onClose={onClose} />
      <FormBody>
        {children}
        <ErrorBox>{error}</ErrorBox>
      </FormBody>
      <FormFooter
        onCancel={onClose}
        submitLabel={pending ? 'Salvando…' : submitLabel}
        disabled={!valid || pending}
        missing={pending ? undefined : missing}
        danger={danger}
      />
    </form>
  )
}

export type DeleteTarget = { model: Deletable; id: string; name: string; text?: string }

export function ConfirmDelete({ target, onClose, onDone }: { target: DeleteTarget | null; onClose: () => void; onDone?: () => void }) {
  return (
    <Dialog open={!!target} onClose={onClose}>
      {target && (
        <FormShell
          title={`Excluir ${target.name}?`}
          description={target.text ?? 'Sai do site na hora. Não dá para desfazer.'}
          onClose={onClose}
          valid
          danger
          submitLabel="Excluir"
          save={async () => {
            const r = await actions.deleteEntry(target.model, target.id)
            if (r.ok) onDone?.()
            return r
          }}
        />
      )}
    </Dialog>
  )
}
