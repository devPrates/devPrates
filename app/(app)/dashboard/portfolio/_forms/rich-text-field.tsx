'use client'

// Carrega o editor visual só quando um formulário com texto rico abre: o
// Tiptap não entra no resto do dashboard.
import dynamic from 'next/dynamic'

export const RichTextField = dynamic(() => import('./rich-text-editor'), {
  ssr: false,
  loading: () => <div className="h-44 animate-pulse rounded-md border border-zinc-800 bg-zinc-900" />,
})
