// The colours of the Terminal page: Monokai Pro, on its own dark ground in every theme, light or
// dark, as terminals are. Orange stands in for blue, as in Monokai Pro: blue on dark is hard to read.
export const terminalColors = {
  ground: '#2d2a2e',
  raised: '#3a373c',
  line: '#4a474d',
  text: '#fcfcfa',
  dim: '#a5a2a6',
  pink: '#ff6188',
  green: '#a9dc76',
  yellow: '#ffd866',
  orange: '#fc9867',
  purple: '#ab9df2',
  cyan: '#78dce8',
  selection: '#5b4a5e',
} as const;

const c = terminalColors;

/** For xterm.js. The bright ones are a little milkier. */
export const terminalTheme = {
  background: c.ground,
  foreground: c.text,
  cursor: c.pink,
  cursorAccent: c.ground,
  selectionBackground: c.selection,
  selectionInactiveBackground: c.line,
  scrollbarSliderBackground: '#fcfcfa26',
  scrollbarSliderHoverBackground: '#fcfcfa4d',
  scrollbarSliderActiveBackground: '#ff618899',
  black: '#403e41',
  red: c.pink,
  green: c.green,
  yellow: c.yellow,
  blue: c.orange,
  magenta: c.purple,
  cyan: c.cyan,
  white: '#e6e3e6',
  brightBlack: '#939094',
  brightRed: '#ff8aa7',
  brightGreen: '#c3ea9b',
  brightYellow: '#ffe594',
  brightBlue: '#fdb592',
  brightMagenta: '#c6bcf7',
  brightCyan: '#a3e8f0',
  brightWhite: c.text,
} as const;

/** The same colours as CSS variables, for the frame around it. */
export const terminalVars = Object.fromEntries(Object.entries(c).map(([name, value]) => [`--term-${name}`, value])) as Record<
  `--term-${keyof typeof c}`,
  string
>;
