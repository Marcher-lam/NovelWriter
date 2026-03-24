import { ReactNode } from 'react'

interface AppLayoutProps {
  header: ReactNode
  sidebar: ReactNode
  editor: ReactNode
  footer: ReactNode
}

export function AppLayout({ header, sidebar, editor, footer }: AppLayoutProps) {
  return (
    <div className="h-screen w-screen flex flex-col bg-background">
      {header}
      <div className="flex-1 flex overflow-hidden">
        {sidebar}
        {editor}
      </div>
      {footer}
    </div>
  )
}
