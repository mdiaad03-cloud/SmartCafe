// The static host cannot send X-Frame-Options, so the page checks for itself that it is not framed (clickjacking).
export function isFramed(win = window) {
  try {
    return win.top !== win.self
  } catch {
    // Reading a cross-origin parent can throw, and that only happens inside a frame.
    return true
  }
}
