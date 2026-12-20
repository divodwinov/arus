import type { Transition } from 'framer-motion'

/** Spring halus ala iOS. */
export const spring: Transition = { type: 'spring', stiffness: 420, damping: 38, mass: 0.9 }
export const springSoft: Transition = { type: 'spring', stiffness: 300, damping: 34 }
export const springSheet: Transition = { type: 'spring', stiffness: 380, damping: 40, mass: 1 }
