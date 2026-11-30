export function Avatar({ name, initials }: { name?: string; initials?: string }) {
  const text =
    initials ||
    (name || '?')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase()
  return (
    <span className="av" title={name}>
      {text}
    </span>
  )
}
