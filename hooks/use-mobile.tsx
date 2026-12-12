import * as React from "react"

const MOBILE_BREAKPOINT = 768
const MOBILE_QUERY = `(width < ${MOBILE_BREAKPOINT}px)`

function subscribe(onChange: () => void) {
  const media = window.matchMedia(MOBILE_QUERY)
  media.addEventListener("change", onChange)
  return () => media.removeEventListener("change", onChange)
}

export function useIsMobile() {
  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false
  )
}
