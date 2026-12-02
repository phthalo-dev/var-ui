import { highlightCode, highlightCodeClassName } from './highlightCode';

/**
 * Sync highlight.js highlighting. Put `highlightCodeClassName(lang)` on the `<code>` element: it
 * adds the `codeHighlight` recipe, which colours the tokens with the theme's `color.code.*`.
 */
export { highlightCode, highlightCodeClassName };

export type HighlightedCodeBlockContent = {
  codeHtml?: string;
  codeClassName?: string;
  lineHtml?: string[];
};

/** Build pre-highlighted HTML for `CodeBlock` from plain source. */
export function highlightCodeBlockContent(
  code: string,
  language?: string,
  options?: { showLineNumbers?: boolean },
): HighlightedCodeBlockContent {
  if (!language) return {};

  if (options?.showLineNumbers) {
    const lines = code.replace(/\n$/, '').split('\n');
    return {
      lineHtml: lines.map((line) => highlightCode(line, language) || '&nbsp;'),
      codeClassName: highlightCodeClassName(language),
    };
  }

  return {
    codeHtml: highlightCode(code, language),
    codeClassName: highlightCodeClassName(language),
  };
}
