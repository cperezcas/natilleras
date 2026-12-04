import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { formatNumero, parseMonto } from '@/domain/money'
import { cx } from './cx'

const control =
  'block w-full min-h-11 rounded-xl border border-line-strong bg-surface px-3.5 text-ink ' +
  'placeholder:text-ink-muted/70 transition-colors hover:border-ink-muted ' +
  'disabled:bg-sunken disabled:text-ink-muted aria-[invalid=true]:border-danger-600'

interface FieldProps {
  label: string
  hint?: string
  error?: string
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode
  className?: string
}

/** Etiqueta visible + ayuda + error junto al campo, con `aria-describedby`. */
export function Field({ label, hint, error, children, className }: FieldProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errId = error ? `${id}-err` : undefined
  const describedBy = [hintId, errId].filter(Boolean).join(' ') || undefined
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink-soft">
        {label}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {hint && !error && (
        <p id={hintId} className="text-sm text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} role="alert" className="text-sm font-medium text-danger-700">
          {error}
        </p>
      )}
    </div>
  )
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  label: string
  hint?: string
  error?: string
  fieldClassName?: string
}

export function TextField({ label, hint, error, fieldClassName, className, ...rest }: InputProps) {
  return (
    <Field label={label} hint={hint} error={error} className={fieldClassName}>
      {({ id, describedBy, invalid }) => (
        <input
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cx(control, className)}
          {...rest}
        />
      )}
    </Field>
  )
}

type MoneyProps = Omit<InputProps, 'value' | 'onChange' | 'type'> & {
  value: number
  onValueChange: (n: number) => void
  prefix?: string
}

/** Campo de dinero: muestra separadores de miles, entrega enteros. */
export function MoneyField({
  label,
  hint,
  error,
  fieldClassName,
  className,
  value,
  onValueChange,
  prefix = '$',
  ...rest
}: MoneyProps) {
  return (
    <Field label={label} hint={hint} error={error} className={fieldClassName}>
      {({ id, describedBy, invalid }) => (
        <div className="relative">
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-ink-muted"
          >
            {prefix}
          </span>
          <input
            id={id}
            inputMode="numeric"
            autoComplete="off"
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            className={cx(control, 'pl-8 text-right tabular-nums', className)}
            value={value === 0 ? '' : formatNumero(value)}
            placeholder="0"
            onChange={(e) => onValueChange(parseMonto(e.target.value))}
            {...rest}
          />
        </div>
      )}
    </Field>
  )
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> & {
  label: string
  hint?: string
  error?: string
  fieldClassName?: string
}

export function SelectField({
  label,
  hint,
  error,
  fieldClassName,
  className,
  children,
  ...rest
}: SelectProps) {
  return (
    <Field label={label} hint={hint} error={error} className={fieldClassName}>
      {({ id, describedBy, invalid }) => (
        <select
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cx(control, className)}
          {...rest}
        >
          {children}
        </select>
      )}
    </Field>
  )
}

export function TextAreaField({
  label,
  hint,
  error,
  className,
  ...rest
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & {
  label: string
  hint?: string
  error?: string
}) {
  return (
    <Field label={label} hint={hint} error={error}>
      {({ id, describedBy, invalid }) => (
        <textarea
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cx(control, 'py-2.5', className)}
          rows={3}
          {...rest}
        />
      )}
    </Field>
  )
}

/** Interruptor accesible (checkbox nativo con apariencia de switch). */
export function Switch({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string
  description?: string
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <label
      htmlFor={id}
      className={cx(
        'flex min-h-11 items-center justify-between gap-4 rounded-xl py-1',
        disabled ? 'opacity-50' : 'cursor-pointer',
      )}
    >
      <span className="flex flex-col">
        <span className="text-[0.95rem] font-medium text-ink">{label}</span>
        {description && <span className="text-sm text-ink-muted">{description}</span>}
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className={cx(
          'relative h-7 w-12 shrink-0 rounded-full transition-colors duration-150',
          'peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold-500',
          checked ? 'bg-brand-700' : 'bg-line-strong',
        )}
      >
        <span
          className={cx(
            'absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform duration-150',
            checked && 'translate-x-5',
          )}
        />
      </span>
    </label>
  )
}
