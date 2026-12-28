export function $<T extends Element = HTMLElement>(selector: string) {
  return document.querySelector<T>(selector)!;
}
