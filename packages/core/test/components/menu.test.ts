import { describe, expect, it } from 'vite-plus/test';
import { getRegisteredCss } from 'typestyles';
import { menu } from '../../src/components/menu';
import { defaultTheme } from '../../src/theme/register-default';

function declarationsFor(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|[}\\n])\\s*${escaped}(?![\\w-])\\s*\\{([^}]*)\\}`, 'g');
  return [...css.matchAll(re)].map((match) => match[1] ?? '').join('\n');
}

describe('menu recipe', () => {
  it('emits a theme override for a slotted color var on the host and the popover', () => {
    menu();
    defaultTheme.override({
      name: 'menu-popover-vars',
      components: {
        menu: {
          vars: {
            popoverBackground: 'var(--color-app)',
            anchorX: '4px',
          },
        },
      },
    });

    const css = getRegisteredCss();
    const host = declarationsFor(css, '.theme-var-ui-menu-popover-vars .var-ui-menu');
    const popover = declarationsFor(css, '.theme-var-ui-menu-popover-vars .var-ui-menu__popover');

    expect(host).toContain(`${menu.vars.popoverBackground.name}: var(--color-app)`);
    expect(host).toContain(`${menu.vars.anchorX.name}: 4px`);
    expect(popover).toContain(`${menu.vars.popoverBackground.name}: var(--color-app)`);
    expect(popover).not.toContain(menu.vars.anchorX.name);
  });
});
