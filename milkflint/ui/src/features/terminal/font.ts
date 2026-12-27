// The font of the terminal: that of the theme, and the icons of a Nerd Font when this computer has one.
const FONT = 'milkflint.terminal.font';

/** The browser takes a letter that the font before it lacks from here: the icons of zsh and starship prompts. */
const ICONS = [
  'Symbols Nerd Font Mono',
  'Symbols Nerd Font',
  'MesloLGS NF',
  'MesloLGS Nerd Font Mono',
  'JetBrainsMono Nerd Font Mono',
  'JetBrainsMono Nerd Font',
  'JetBrainsMono NF',
  'FiraCode Nerd Font Mono',
  'FiraCode Nerd Font',
  'Hack Nerd Font Mono',
  'Hack Nerd Font',
  'CaskaydiaCove Nerd Font Mono',
  'CaskaydiaCove Nerd Font',
  'CaskaydiaCove NF',
];

/** Font names as a person types them, with or without quotes. */
function names(text: string): string[] {
  return text
    .split(',')
    .map((name) => name.replace(/["'\\;{}<>\n]/g, '').trim())
    .filter((name) => name !== '');
}

/** The person's own font first, then the usual one, then the icons. `usual` is a CSS list of fonts. */
export function fontStack(own: string, usual: string): string {
  const generic = /,?\s*(monospace|ui-monospace)\s*$/;
  const quoted = (list: readonly string[]): string[] => list.map((name) => `"${name}"`);
  return [...quoted(names(own)), usual.replace(generic, ''), ...quoted(ICONS), 'monospace'].filter((f) => f !== '').join(', ');
}

export function savedFont(): string {
  try {
    return localStorage.getItem(FONT) ?? '';
  } catch {
    // storage is blocked: the usual font
    return '';
  }
}

export function saveFont(own: string): void {
  try {
    if (own === '') localStorage.removeItem(FONT);
    else localStorage.setItem(FONT, own);
  } catch {
    // it stays for this visit
  }
}
