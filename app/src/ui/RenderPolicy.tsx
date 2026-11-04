import { createContext } from 'react'

/** Optional host policy. Normal product behaviour is unchanged without a provider. */
export const RenderPolicy = createContext<{ reducedMotion?: boolean }>({})
