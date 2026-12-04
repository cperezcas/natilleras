import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cx } from './cx'

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">{title}</h1>
        {subtitle && <p className="mt-1 text-[0.95rem] text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

type Tone = 'neutral' | 'ok' | 'warn' | 'danger' | 'info'
const tones: Record<Tone, string> = {
  neutral: 'bg-sunken text-ink-soft',
  ok: 'bg-brand-100 text-brand-800',
  warn: 'bg-gold-100 text-gold-800',
  danger: 'bg-danger-50 text-danger-700',
  info: 'bg-info-50 text-info-700',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        tones[tone],
      )}
    >
      {children}
    </span>
  )
}

export function Stat({
  label,
  value,
  hint,
  tone = 'neutral',
  icon,
}: {
  label: string
  value: string
  hint?: string
  tone?: 'neutral' | 'brand' | 'gold'
  icon?: ReactNode
}) {
  return (
    <div
      className={cx(
        'card p-4 sm:p-5',
        tone === 'brand' && 'border-transparent bg-brand-800 text-white',
        tone === 'gold' && 'border-gold-300 bg-gold-100',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p
          className={cx(
            'text-sm font-medium',
            tone === 'brand' ? 'text-brand-100' : 'text-ink-muted',
          )}
        >
          {label}
        </p>
        {icon && <span aria-hidden>{icon}</span>}
      </div>
      <p className="mt-1.5 text-xl font-bold tracking-tight tabular-nums sm:text-2xl">{value}</p>
      {hint && (
        <p className={cx('mt-1 text-sm', tone === 'brand' ? 'text-brand-200' : 'text-ink-muted')}>
          {hint}
        </p>
      )}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div
        className="flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"
        aria-hidden
      >
        {icon}
      </div>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="max-w-md text-[0.95rem] text-ink-muted">{description}</p>
      {action && <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}

export function Callout({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'warn' | 'danger' | 'ok'
  title?: string
  children: ReactNode
}) {
  const t = {
    info: 'border-info-700/25 bg-info-50 text-ink',
    warn: 'border-gold-500/50 bg-gold-100 text-ink',
    danger: 'border-danger-600/30 bg-danger-50 text-ink',
    ok: 'border-brand-600/30 bg-brand-50 text-ink',
  }[tone]
  return (
    <div
      role={tone === 'danger' || tone === 'warn' ? 'alert' : 'note'}
      className={cx('rounded-xl border p-4 text-[0.95rem]', t)}
    >
      {title && <p className="mb-1 font-semibold">{title}</p>}
      <div className="text-ink-soft">{children}</div>
    </div>
  )
}

/** Tabla responsive: se desplaza horizontalmente dentro de su contenedor. */
export function TableWrap({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="card scroll-x" role="region" aria-label={label} tabIndex={0}>
      {children}
    </div>
  )
}

export const th =
  'whitespace-nowrap px-3.5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted'
export const td = 'px-3.5 py-3 text-[0.95rem]'

/** Enlace con apariencia de botón primario (para acciones de navegación en estados vacíos). */
export function LinkButtonLike({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-700 px-4 font-semibold text-white transition-colors hover:bg-brand-800"
    >
      {children}
    </Link>
  )
}
