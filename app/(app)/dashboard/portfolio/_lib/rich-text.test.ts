import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromTiptap, type RichTextAST, richTextIsEmpty, toTiptap } from './rich-text'

// Formato real salvo pelo Hygraph (experiência da Prefeitura).
const real: RichTextAST = {
  children: [
    {
      type: 'paragraph',
      children: [
        { text: 'Sites em ' },
        { bold: true, text: 'PHP' },
        { text: ' e ' },
        { type: 'link', href: 'https://wordpress.org', openInNewTab: true, children: [{ text: 'WordPress' }] },
        { text: '.' },
      ],
    },
    {
      type: 'bulleted-list',
      children: [
        { type: 'list-item', children: [{ type: 'list-item-child', children: [{ text: 'Diagnóstico.' }] }] },
        { type: 'list-item', children: [{ type: 'list-item-child', children: [{ italic: true, text: 'Backups.' }] }] },
      ],
    },
    { type: 'paragraph', children: [{ text: '' }] },
  ],
}

test('Hygraph -> Tiptap mantém marcas, links e listas', () => {
  const doc = toTiptap(real)
  assert.equal(doc.type, 'doc')
  const [p, list] = doc.content!
  assert.deepEqual(p.content![1], { type: 'text', text: 'PHP', marks: [{ type: 'bold' }] })
  assert.deepEqual(p.content![3].marks, [{ type: 'link', attrs: { href: 'https://wordpress.org', target: '_blank' } }])
  assert.equal(list.type, 'bulletList')
  assert.deepEqual(list.content![0], {
    type: 'listItem',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Diagnóstico.' }] }],
  })
})

test('ida e volta devolve o mesmo conteúdo (sem o parágrafo vazio do fim)', () => {
  const back = fromTiptap(toTiptap(real))
  assert.deepEqual(back, { children: real.children.slice(0, 2) })
})

test('títulos, citação, código e listas numeradas', () => {
  const ast: RichTextAST = {
    children: [
      { type: 'heading-two', children: [{ text: 'Título' }] },
      { type: 'heading-three', children: [{ text: 'Sub', code: true }] },
      { type: 'block-quote', children: [{ type: 'paragraph', children: [{ text: 'Frase' }] }] },
      { type: 'code-block', children: [{ text: 'npm i' }] },
      {
        type: 'numbered-list',
        children: [{ type: 'list-item', children: [{ type: 'list-item-child', children: [{ text: 'Um', strikeThrough: true }] }] }],
      },
    ],
  }
  assert.deepEqual(fromTiptap(toTiptap(ast)), ast)
})

test('texto solto em citação e lista vira parágrafo no editor', () => {
  const doc = toTiptap({
    children: [
      { type: 'block-quote', children: [{ text: 'Solto' }] },
      { type: 'bulleted-list', children: [{ type: 'list-item', children: [{ text: 'Direto' }] }] },
    ],
  })
  assert.deepEqual(doc.content![0], { type: 'blockquote', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Solto' }] }] })
  assert.deepEqual(doc.content![1].content![0].content![0], { type: 'paragraph', content: [{ type: 'text', text: 'Direto' }] })
})

test('trechos seguidos com o mesmo link viram um link só', () => {
  const ast = fromTiptap({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'meu ', marks: [{ type: 'link', attrs: { href: 'https://a.com', target: null } }] },
          { type: 'text', text: 'site', marks: [{ type: 'bold' }, { type: 'link', attrs: { href: 'https://a.com', target: null } }] },
          { type: 'hardBreak' },
          { type: 'text', text: 'fim' },
        ],
      },
    ],
  })
  assert.deepEqual(ast.children[0].children, [
    { type: 'link', href: 'https://a.com', children: [{ text: 'meu ' }, { text: 'site', bold: true }] },
    { text: '\n' },
    { text: 'fim' },
  ])
})

test('bloco desconhecido vira parágrafo com o texto; vazio não gera nó vazio', () => {
  const doc = toTiptap({ children: [{ type: 'table', children: [{ type: 'table_row', children: [{ text: 'célula' }] }] }] })
  assert.deepEqual(doc.content, [{ type: 'paragraph', content: [{ type: 'text', text: 'célula' }] }])
  assert.deepEqual(toTiptap(null).content, [{ type: 'paragraph' }])
  assert.deepEqual(fromTiptap({ type: 'doc', content: [{ type: 'paragraph' }] }), {
    children: [{ type: 'paragraph', children: [{ text: '' }] }],
  })
})

test('richTextIsEmpty', () => {
  assert.equal(richTextIsEmpty(null), true)
  assert.equal(richTextIsEmpty({ children: [{ type: 'paragraph', children: [{ text: '  ' }] }] }), true)
  assert.equal(richTextIsEmpty(real), false)
})
