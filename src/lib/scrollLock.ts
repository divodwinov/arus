/**
 * Page scroll lock shared by every sheet and the PIN screen.
 * A counter, not "remember the old value": with stacked sheets closing in any order,
 * restoring a remembered value could leave the page stuck unscrollable.
 */
let count = 0

const apply = () => {
  document.body.style.overflow = count > 0 ? 'hidden' : ''
}

/** Lock page scroll; call the returned function once to release. */
export function lockScroll(): () => void {
  count++
  apply()
  let released = false
  return () => {
    if (released) return
    released = true
    count = Math.max(0, count - 1)
    apply()
  }
}
