import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export function AuthFlowLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="auth-flow-page">
      <Link className="auth-flow-brand" to="/login" aria-label="Orbito sign in"><i>◒</i> orbito</Link>
      <section className="auth-flow-card">
        <h1>{title}</h1>
        <p className="muted auth-flow-subtitle">{subtitle}</p>
        {children}
      </section>
      <small className="auth-flow-foot">© 2026 Orbito HR</small>
    </main>
  )
}
