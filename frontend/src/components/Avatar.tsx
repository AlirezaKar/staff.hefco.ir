export function Avatar({ name, initials, src }: { name?: string; initials?: string; src?: string | null }) {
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
    <span className={`av${src ? ' av-image' : ''}`} title={name}>
      {src ? <img src={src} alt={name ? `${name} profile` : 'Profile'} /> : text}
    </span>
  )
}
