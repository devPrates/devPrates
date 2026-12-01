// Datas do Hygraph (YYYY-MM-DD) para texto. Meio-dia evita virar o dia por fuso.
const at = (d: string) => new Date(`${d}T12:00:00`)

export const monthYear = (d: string | null) =>
  d ? at(d).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('. de ', ' ').replace(' de ', ' ') : ''

export const year = (d: string | null) => (d ? d.slice(0, 4) : '')

export const period = (start: string | null, end: string | null) =>
  start ? `${monthYear(start)} – ${end ? monthYear(end) : 'atual'}` : ''

// Acentos soltos depois do normalize('NFD') (U+0300 a U+036F).
const ACCENTS = new RegExp('[' + String.fromCharCode(0x300) + '-' + String.fromCharCode(0x36f) + ']', 'g')

// Enquanto digita: deixa o hífen do fim (senão não dá para digitar "meu-site").
export const slugTyping = (s: string) =>
  s
    .normalize('NFD')
    .replace(ACCENTS, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 100)

// Endereço do projeto a partir do título: "Sistema Agroclima.NET" -> "sistema-agroclima-net".
export const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(ACCENTS, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
