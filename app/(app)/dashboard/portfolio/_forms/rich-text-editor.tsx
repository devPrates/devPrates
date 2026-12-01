'use client'

// Editor visual (Tiptap) das descrições com formatação. Guarda e devolve o
// RichText do Hygraph; a conversão fica em _lib/rich-text.ts. Só os recursos
// que o site exibe: títulos, negrito, itálico, sublinhado, listas, citação,
// código e link.
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
  Unlink,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/app/lib/utils'
import { fromTiptap, type RichTextAST, toTiptap } from '../_lib/rich-text'

const IDLE = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  code: false,
  h2: false,
  h3: false,
  bullet: false,
  ordered: false,
  quote: false,
  link: false,
  href: '',
  canUndo: false,
  canRedo: false,
}

export default function RichTextEditor({
  id,
  value,
  onChange,
  placeholder,
}: {
  id?: string
  value: RichTextAST | null
  onChange: (v: RichTextAST) => void
  placeholder?: string
}) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        horizontalRule: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
      }),
    ],
    content: toTiptap(value),
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        'aria-multiline': 'true',
        role: 'textbox',
        ...(placeholder ? { 'aria-placeholder': placeholder } : {}),
        class: 'min-h-32 px-3 py-2.5 text-sm leading-relaxed text-zinc-200 outline-none',
      },
    },
    onUpdate: ({ editor }) => onChange(fromTiptap(editor.getJSON())),
  })

  // Estado da barra (botões ativos). Pode chegar null mesmo com o editor
  // pronto: o Tiptap só recalcula na primeira edição. Por isso a tela não
  // espera por ele (esperar deixava o editor preso no carregamento).
  const state =
    useEditorState({
      editor,
      selector: ({ editor: e }) =>
        e
          ? {
              bold: e.isActive('bold'),
              italic: e.isActive('italic'),
              underline: e.isActive('underline'),
              strike: e.isActive('strike'),
              code: e.isActive('code'),
              h2: e.isActive('heading', { level: 2 }),
              h3: e.isActive('heading', { level: 3 }),
              bullet: e.isActive('bulletList'),
              ordered: e.isActive('orderedList'),
              quote: e.isActive('blockquote'),
              link: e.isActive('link'),
              href: (e.getAttributes('link').href as string | undefined) ?? '',
              canUndo: e.can().undo(),
              canRedo: e.can().redo(),
            }
          : null,
    }) ?? IDLE

  const [linkOpen, setLinkOpen] = useState(false)
  const [href, setHref] = useState('')

  if (!editor) return <div className="h-44 animate-pulse rounded-md border border-zinc-800 bg-zinc-900" />

  const chain = () => editor.chain().focus()
  const tools: [LucideIcon, string, boolean, () => void][] = [
    [Bold, 'Negrito', state.bold, () => chain().toggleBold().run()],
    [Italic, 'Itálico', state.italic, () => chain().toggleItalic().run()],
    [Underline, 'Sublinhado', state.underline, () => chain().toggleUnderline().run()],
    [Strikethrough, 'Riscado', state.strike, () => chain().toggleStrike().run()],
    [Code, 'Código', state.code, () => chain().toggleCode().run()],
    [Heading2, 'Título', state.h2, () => chain().toggleHeading({ level: 2 }).run()],
    [Heading3, 'Subtítulo', state.h3, () => chain().toggleHeading({ level: 3 }).run()],
    [List, 'Lista', state.bullet, () => chain().toggleBulletList().run()],
    [ListOrdered, 'Lista numerada', state.ordered, () => chain().toggleOrderedList().run()],
    [Quote, 'Citação', state.quote, () => chain().toggleBlockquote().run()],
  ]

  const openLink = () => {
    setHref(state.href)
    setLinkOpen(true)
  }
  const applyLink = () => {
    const url = href.trim()
    if (!url) chain().extendMarkRange('link').unsetLink().run()
    else chain().extendMarkRange('link').setLink({ href: /^(https?:|mailto:|tel:)/i.test(url) ? url : `https://${url}`, target: '_blank' }).run()
    setLinkOpen(false)
  }

  return (
    <div className="overflow-hidden rounded-md border border-zinc-800 bg-zinc-900 focus-within:border-zinc-500 focus-within:ring-2 focus-within:ring-zinc-500/30">
      <div role="toolbar" aria-label="Formatação" className="flex flex-wrap items-center gap-0.5 border-b border-zinc-800 px-1.5 py-1">
        {tools.map(([Icon, label, active, run]) => (
          <ToolButton key={label} label={label} active={active} onClick={run}>
            <Icon className="size-4" />
          </ToolButton>
        ))}
        <ToolButton label="Link" active={state.link || linkOpen} onClick={openLink}>
          <LinkIcon className="size-4" />
        </ToolButton>
        {state.link && (
          <ToolButton label="Tirar link" active={false} onClick={() => chain().extendMarkRange('link').unsetLink().run()}>
            <Unlink className="size-4" />
          </ToolButton>
        )}
        <span className="mx-1 h-5 w-px bg-zinc-800" />
        <ToolButton label="Desfazer" active={false} disabled={!state.canUndo} onClick={() => chain().undo().run()}>
          <Undo2 className="size-4" />
        </ToolButton>
        <ToolButton label="Refazer" active={false} disabled={!state.canRedo} onClick={() => chain().redo().run()}>
          <Redo2 className="size-4" />
        </ToolButton>
      </div>
      {linkOpen && (
        <div className="flex items-center gap-2 border-b border-zinc-800 bg-zinc-950/60 px-2 py-1.5">
          <input
            autoFocus
            value={href}
            onChange={(e) => setHref(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                applyLink()
              }
              if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                setLinkOpen(false)
              }
            }}
            placeholder="https://… (vazio tira o link)"
            aria-label="Endereço do link"
            className="h-7 min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 text-xs text-zinc-100 outline-none focus-visible:border-zinc-500"
          />
          <button type="button" onClick={applyLink} className="h-7 rounded bg-zinc-100 px-2.5 text-xs font-medium text-zinc-900 hover:bg-white">
            Aplicar
          </button>
          <button type="button" onClick={() => setLinkOpen(false)} className="h-7 px-1.5 text-xs text-zinc-400 hover:text-zinc-200">
            Cancelar
          </button>
        </div>
      )}
      <EditorContent
        editor={editor}
        className={cn(
          '[&_.ProseMirror]:min-h-32',
          '[&_h2]:mb-1 [&_h2]:mt-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-zinc-100',
          '[&_h3]:mb-1 [&_h3]:mt-3 [&_h3]:font-semibold [&_h3]:text-zinc-100',
          '[&_p]:my-1.5 [&_strong]:font-semibold [&_strong]:text-zinc-100',
          '[&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li_p]:my-0.5',
          '[&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-zinc-600 [&_blockquote]:pl-3 [&_blockquote]:text-zinc-400',
          '[&_code]:rounded [&_code]:bg-zinc-800 [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.85em]',
          '[&_pre]:my-2 [&_pre]:rounded-md [&_pre]:bg-zinc-950 [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0',
          '[&_a]:text-sky-300 [&_a]:underline [&_a]:underline-offset-2',
        )}
      />
    </div>
  )
}

function ToolButton({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string
  active: boolean
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // Não tira o foco do editor (mantém a seleção).
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        'inline-flex size-7 items-center justify-center rounded transition-colors disabled:opacity-30',
        active ? 'bg-white/15 text-zinc-100' : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100',
      )}
    >
      {children}
    </button>
  )
}
