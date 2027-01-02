// Collects user-visible text that still has Latin letters: text nodes and labelling attributes.
// Brand, technical names and the switch to English are the only ones allowed.
const ALLOWED = /Smart Cafe|smartcafe|\bsmart\b|\bcafe\b|\bQR\b|\bV60\b|\bJPG\b|\bPNG\b|\bWebP\b|\bEnglish\b|\bEN\b/g;

export function latinText(root = document.body) {
  const found = [];
  const check = (text) => {
    if (/[A-Za-z]/.test((text || "").replace(ALLOWED, ""))) found.push(text);
  };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) check(walker.currentNode.textContent);
  for (const element of root.querySelectorAll("[aria-label], [placeholder], [alt], [title]")) {
    for (const name of ["aria-label", "placeholder", "alt", "title"]) check(element.getAttribute(name));
  }
  return found;
}
