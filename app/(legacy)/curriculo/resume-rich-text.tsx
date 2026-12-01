import { RichText } from '@graphcms/rich-text-react-renderer'
import type { RichTextContent } from '@graphcms/rich-text-types'

// Rich text do Hygraph no visual do currículo (papel branco, texto preto).
// Em experiências, a lista ganha o rótulo "Principais atividades".
export function ResumeRichText({ content, activities }: { content: RichTextContent; activities?: boolean }) {
  return (
    <RichText
      content={content}
      renderers={{
        p: ({ children }) => <p className="mt-2 text-justify">{children}</p>,
        bold: ({ children }) => <strong>{children}</strong>,
        ul: ({ children }) => (
          <>
            {activities && <p className="mt-2 text-sm font-semibold">Principais atividades:</p>}
            <ul className="list-inside list-disc [&>li]:ml-4">{children}</ul>
          </>
        ),
        ol: ({ children }) => <ol className="list-inside list-decimal [&>li]:ml-4">{children}</ol>,
        h2: ({ children }) => <h3 className="mt-3 font-semibold">{children}</h3>,
        h3: ({ children }) => <h4 className="mt-2 text-sm font-semibold">{children}</h4>,
        a: ({ children, href, openInNewTab }) => (
          <a href={href} className="underline" target={openInNewTab ? '_blank' : undefined} rel={openInNewTab ? 'noreferrer' : undefined}>
            {children}
          </a>
        ),
      }}
    />
  )
}
