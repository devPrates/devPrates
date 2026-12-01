import { ReactNode } from 'react'
import { Particles } from './_components/particles/particles'
import { Cursor } from './_components/motion/cursor'
import { IntroProvider } from './_components/motion/intro'
import { MotionProvider } from './_components/motion/motion-provider'
import { Preloader } from './_components/motion/preloader'
import { SmoothScroll } from './_components/motion/smooth-scroll'
import { Footer } from './_components/shell/footer'
import { Nav } from './_components/shell/nav'
import { SideLabel } from './_components/shell/side-label'
import { Analytics } from '@vercel/analytics/next'

// Shell da home (tema Prates). Páginas internas usam app/(pages); o
// currículo ainda usa app/(legacy).
export default function HomeLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="prates" className="relative bg-walnut text-cream">
      <MotionProvider>
        <IntroProvider>
          <SmoothScroll>
            <Preloader />
            <Cursor />
            <Particles />
            <Nav />
            <SideLabel />
            <main className="relative">{children}</main>
            <Footer />
          </SmoothScroll>
        </IntroProvider>
      </MotionProvider>
      <Analytics />
    </div>
  )
}
