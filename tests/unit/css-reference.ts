import { format } from 'prettier';

export interface CssRule {
  selector: string;
  declarations: Record<string, string>;
}

// The reference contains regular blocks and nested media/keyframe rules.
// Formatting first normalizes numeric, quote, and whitespace conventions.
export async function readCssRules(css: string): Promise<CssRule[]> {
  const formatted = await format(css, { parser: 'css', singleQuote: true });
  const clean = formatted.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: CssRule[] = [];
  function visit(text: string, context = ''): void {
    let cursor = 0;
    while (cursor < text.length) {
      const open = text.indexOf('{', cursor);
      if (open < 0) break;
      const selector = text.slice(cursor, open).trim();
      let end = open + 1;
      let depth = 1;
      for (; end < text.length && depth > 0; end++) {
        if (text[end] === '{') depth++;
        if (text[end] === '}') depth--;
      }
      if (depth !== 0) throw new Error('Unbalanced CSS reference');
      const body = text.slice(open + 1, end - 1);
      if (selector.startsWith('@')) {
        visit(body, `${context}${selector} / `);
      } else {
        const declarations: Record<string, string> = {};
        for (const declaration of body.split(';')) {
          const colon = declaration.indexOf(':');
          if (colon < 0) continue;
          declarations[declaration.slice(0, colon).trim()] = declaration
            .slice(colon + 1)
            .trim()
            .replace(/\s+/g, ' ')
            .replace(/\(\s+/g, '(')
            .replace(/\s+\)/g, ')');
        }
        rules.push({ selector: context + selector, declarations });
      }
      cursor = end;
    }
  }
  visit(clean);
  return rules;
}
