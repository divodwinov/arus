/**
 * What Android's back button closes: the last thing opened comes first (a sheet over a sheet,
 * then the sheet under it). With nothing open, the app decides (see App.tsx).
 */
const stack: { close: () => void }[] = []

/** Register something that back should close. Call the returned function once it's gone. */
export function pushBack(close: () => void): () => void {
  const entry = { close }
  stack.push(entry)
  return () => {
    const i = stack.indexOf(entry)
    if (i >= 0) stack.splice(i, 1)
  }
}

export function goBack(nothingOpen: () => void) {
  const top = stack[stack.length - 1]
  if (top) top.close()
  else nothingOpen()
}
