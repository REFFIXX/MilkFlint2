/** 0.1.0_beta3-r1 → 0.1.0 beta 3 */
export function addonVersion(v: string): string {
  return v.replace(/-r\d+$/, '').replace(/_(alpha|beta|rc)(\d*)$/, (_, word: string, n: string) => ` ${word} ${n}`.trimEnd());
}
