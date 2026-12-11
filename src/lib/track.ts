// Měření běží jen po souhlasu (jinak posthog/__gtag neexistují). Nikdy sem nedávat jméno, e-mail ani zprávu.
export function track(event: string, props: Record<string, string | number> = {}) {
  ;(window as any).posthog?.capture(event, props)
  ;(window as any).__gtag?.('event', event, props)
}
