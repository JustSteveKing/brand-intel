// Renders a timestamp in the viewer's locale/timezone. `suppressHydrationWarning`
// because the server and client locales/timezones legitimately differ — React
// keeps the client value without warning.
export function LocalDate({
  value,
  className,
}: {
  value: Date | string | number
  className?: string
}) {
  return (
    <span suppressHydrationWarning className={className}>
      {new Date(value).toLocaleString()}
    </span>
  )
}
