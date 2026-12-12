import type { ButtonHTMLAttributes, ComponentChildren } from 'preact'

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'size' | 'type'> {
  variant?: 'primary' | 'secondary' | 'ghost'
  size?: 'md' | 'sm'
  block?: boolean
  active?: boolean
  disabled?: boolean
  type?: 'button' | 'submit'
  children?: ComponentChildren
}

/** The one button. Heights: md 48px, sm 44px (the minimum tap target). */
export function Button({ variant = 'secondary', size = 'md', block, active, class: cls, className, type = 'button', ...rest }: ButtonProps) {
  const classes = ['btn', `btn-${variant}`, `btn-${size}`, block && 'btn-block', active && 'is-active', cls, className]
    .filter(Boolean)
    .join(' ')
  return <button type={type} class={classes} aria-pressed={active === undefined ? undefined : active} {...rest} />
}

/** Square icon-only button, 44px. Always pass `label` for screen readers. */
export function IconButton({ label, children, class: cls, ...rest }: ButtonProps & { label: string }) {
  return (
    <Button variant="ghost" size="sm" class={['btn-icon', cls].filter(Boolean).join(' ')} aria-label={label} title={label} {...rest}>
      {children}
    </Button>
  )
}
