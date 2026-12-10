// =============================================================================
// useBreakpoint — responsive helpers using @vueuse/core matchMedia
// =============================================================================

import { useMediaQuery } from '@vueuse/core'

export function useBreakpoint() {
  const isMobile = useMediaQuery('(max-width: 992px)')
  const isTablet = useMediaQuery('(min-width: 993px) and (max-width: 1024px)')
  const isDesktop = useMediaQuery('(min-width: 1025px)')
  const isSmallPhone = useMediaQuery('(max-width: 480px)')

  return { isMobile, isTablet, isDesktop, isSmallPhone }
}
