// Conversão entre o JSON do editor (Tiptap) e o RichText do Hygraph (AST no
// formato Slate). Roda no navegador (editor) e no servidor (validação), sem
// dependências. O que o editor não tem (imagem, tabela, embed) vira parágrafo
// com o texto, para não perder conteúdo em silêncio.

export type HygraphText = {
  text: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  code?: boolean
  strikeThrough?: boolean
}
export type HygraphElement = {
  type: string
  children: HygraphNode[]
  href?: string
  openInNewTab?: boolean
}
export type HygraphNode = HygraphText | HygraphElement
export type RichTextAST = { children: HygraphElement[] }

export type TiptapMark = { type: string; attrs?: Record<string, unknown> }
export type TiptapNode = {
  type: string
  attrs?: Record<string, unknown>
  content?: TiptapNode[]
  marks?: TiptapMark[]
  text?: string
}

const HEADINGS = ['one', 'two', 'three', 'four', 'five', 'six']
const TEXT_MARKS: [keyof HygraphText, string][] = [
  ['bold', 'bold'],
  ['italic', 'italic'],
  ['underline', 'underline'],
  ['code', 'code'],
  ['strikeThrough', 'strike'],
]

const isText = (n: HygraphNode): n is HygraphText => typeof (n as HygraphText).text === 'string'
const isInline = (n: HygraphNode) => isText(n) || (n as HygraphElement).type === 'link'

const plainText = (nodes: HygraphNode[] = []): string =>
  nodes.map((n) => (isText(n) ? n.text : plainText(n.children))).join('')

// ---------- Hygraph -> Tiptap ----------

function inlineToTiptap(nodes: HygraphNode[] = [], extra: TiptapMark[] = []): TiptapNode[] {
  return nodes.flatMap((n): TiptapNode[] => {
    if (isText(n)) {
      if (!n.text) return []
      const marks = [...TEXT_MARKS.filter(([k]) => n[k]).map(([, type]) => ({ type })), ...extra]
      return [{ type: 'text', text: n.text, ...(marks.length ? { marks } : {}) }]
    }
    if (n.type === 'link') {
      const link = { type: 'link', attrs: { href: n.href ?? '', target: n.openInNewTab ? '_blank' : null } }
      return inlineToTiptap(n.children, [...extra, link])
    }
    return inlineToTiptap(n.children, extra)
  })
}

const paragraph = (content: TiptapNode[]): TiptapNode => (content.length ? { type: 'paragraph', content } : { type: 'paragraph' })

// Filhos que podem vir como texto solto ou como blocos.
function blocksOrParagraph(children: HygraphNode[] = []): TiptapNode[] {
  if (children.every(isInline)) return [paragraph(inlineToTiptap(children))]
  return children.flatMap((c) => (isInline(c) ? [paragraph(inlineToTiptap([c]))] : blockToTiptap(c as HygraphElement)))
}

function blockToTiptap(node: HygraphElement): TiptapNode[] {
  const { type, children = [] } = node
  if (type === 'paragraph') return [paragraph(inlineToTiptap(children))]
  if (type.startsWith('heading-')) {
    const level = HEADINGS.indexOf(type.slice('heading-'.length)) + 1
    return [{ type: 'heading', attrs: { level: level || 2 }, content: inlineToTiptap(children) }]
  }
  if (type === 'bulleted-list' || type === 'numbered-list') {
    const items = children.filter((c): c is HygraphElement => !isText(c)).flatMap(blockToTiptap)
    return [{ type: type === 'bulleted-list' ? 'bulletList' : 'orderedList', content: items }]
  }
  if (type === 'list-item') {
    const content = children.flatMap((c) => {
      if (isText(c)) return [paragraph(inlineToTiptap([c]))]
      if (c.type === 'list-item-child') return blocksOrParagraph(c.children)
      return blockToTiptap(c)
    })
    return [{ type: 'listItem', content: content.length ? content : [paragraph([])] }]
  }
  if (type === 'block-quote') return [{ type: 'blockquote', content: blocksOrParagraph(children) }]
  if (type === 'code-block') {
    const text = plainText(children)
    return [{ type: 'codeBlock', ...(text ? { content: [{ type: 'text', text }] } : {}) }]
  }
  const text = plainText(children)
  return text ? [paragraph([{ type: 'text', text }])] : []
}

export function toTiptap(ast?: RichTextAST | null): TiptapNode {
  const content = (ast?.children ?? []).flatMap(blockToTiptap)
  return { type: 'doc', content: content.length ? content : [paragraph([])] }
}

// ---------- Tiptap -> Hygraph ----------

function inlineFromTiptap(nodes: TiptapNode[] = []): HygraphNode[] {
  const out: HygraphNode[] = []
  for (const n of nodes) {
    const text = n.type === 'hardBreak' ? '\n' : n.type === 'text' ? (n.text ?? '') : ''
    if (!text) continue
    const leaf: HygraphText = { text }
    for (const [key, type] of TEXT_MARKS) if (n.marks?.some((m) => m.type === type)) (leaf as Record<string, unknown>)[key] = true
    const link = n.marks?.find((m) => m.type === 'link')
    const href = typeof link?.attrs?.href === 'string' ? link.attrs.href : ''
    if (!href) {
      out.push(leaf)
      continue
    }
    const openInNewTab = link?.attrs?.target === '_blank'
    const prev = out[out.length - 1]
    // Trechos seguidos com o mesmo link (ex.: parte em negrito) ficam num link só.
    if (prev && !isText(prev) && prev.type === 'link' && prev.href === href && !!prev.openInNewTab === openInNewTab) {
      prev.children.push(leaf)
    } else {
      out.push({ type: 'link', href, ...(openInNewTab ? { openInNewTab: true } : {}), children: [leaf] })
    }
  }
  return out.length ? out : [{ text: '' }]
}

function blockFromTiptap(node: TiptapNode): HygraphElement[] {
  const content = node.content ?? []
  switch (node.type) {
    case 'paragraph':
      return [{ type: 'paragraph', children: inlineFromTiptap(content) }]
    case 'heading': {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level) || 2))
      return [{ type: `heading-${HEADINGS[level - 1]}`, children: inlineFromTiptap(content) }]
    }
    case 'bulletList':
    case 'orderedList':
      return [{ type: node.type === 'bulletList' ? 'bulleted-list' : 'numbered-list', children: content.flatMap(blockFromTiptap) }]
    case 'listItem':
      return [
        {
          type: 'list-item',
          children: content.flatMap((c) =>
            c.type === 'paragraph' ? [{ type: 'list-item-child', children: inlineFromTiptap(c.content) }] : blockFromTiptap(c),
          ),
        },
      ]
    case 'blockquote':
      return [{ type: 'block-quote', children: content.flatMap(blockFromTiptap) }]
    case 'codeBlock':
      return [{ type: 'code-block', children: [{ text: content.map((c) => c.text ?? '').join('') }] }]
    default:
      return content.length ? [{ type: 'paragraph', children: inlineFromTiptap(content) }] : []
  }
}

export function fromTiptap(doc?: TiptapNode | null): RichTextAST {
  const children = (doc?.content ?? []).flatMap(blockFromTiptap)
  // Parágrafos vazios no fim são só o cursor do editor.
  while (children.length > 1 && isEmptyBlock(children[children.length - 1])) children.pop()
  return { children: children.length ? children : [{ type: 'paragraph', children: [{ text: '' }] }] }
}

const isEmptyBlock = (b: HygraphElement) => b.type === 'paragraph' && !plainText(b.children).trim()

export const richTextIsEmpty = (ast?: RichTextAST | null) => !ast || !plainText(ast.children).trim()

export const richTextPlain = (ast?: RichTextAST | null) => (ast ? plainText(ast.children) : '')
