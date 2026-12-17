import type { TokenRecord } from '../types';

/** Lowercase, separators dropped: `fontSize`, `font-size` and `font size` all match. */
function normalize(text: string): string {
  return text.toLowerCase().replace(/[\s._-]+/g, '');
}

/**
 * Tokens whose path or CSS variable contains `query` (`space`, `text.primary`,
 * `--var-ui-font-size`). Every token when the query is empty.
 */
export function filterTokens(tokens: readonly TokenRecord[], query = ''): TokenRecord[] {
  const needle = normalize(query.replace(/^--var-ui-/, ''));
  if (!needle) return [...tokens];
  return tokens.filter(
    (token) =>
      normalize(token.path).includes(needle) ||
      normalize(token.cssVar.replace(/^--var-ui-/, '')).includes(needle),
  );
}

function formatValue(value: TokenRecord['value']): string {
  if (typeof value === 'object') {
    const { light, dark } = value;
    return light === dark ? String(light) : `${light ?? '—'} / ${dark ?? '—'} (light / dark)`;
  }
  return String(value);
}

/** Aligned `path  --css-var  value` rows. */
export function formatTokens(tokens: readonly TokenRecord[]): string {
  if (tokens.length === 0) return '';
  const pathWidth = Math.max(...tokens.map((token) => token.path.length));
  const varWidth = Math.max(...tokens.map((token) => token.cssVar.length));
  return tokens
    .map(
      (token) =>
        `${token.path.padEnd(pathWidth)}  ${token.cssVar.padEnd(varWidth)}  ${formatValue(token.value)}\n`,
    )
    .join('');
}
