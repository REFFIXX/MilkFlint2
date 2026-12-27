/** Copies text. The router's page is plain http, where the clipboard API isn't there. */
export function copyText(text: string): void {
  if (window.isSecureContext && 'clipboard' in navigator) {
    void navigator.clipboard.writeText(text);
    return;
  }
  const before = document.activeElement;
  const t = document.createElement('textarea');
  t.value = text;
  t.style.position = 'fixed';
  document.body.append(t);
  t.select();
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- the one way to copy on a plain-http page
  document.execCommand('copy');
  t.remove();
  if (before instanceof HTMLElement) before.focus({ preventScroll: true });
}
