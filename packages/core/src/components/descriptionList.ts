import { atProperty, variant, type RecipeVariants } from 'typestyles';
import { typestyles } from '../runtime';
import { designTokens as t } from '../tokens';

const descriptionListColumns = variant.enum(['single', 'multi'], { default: 'single' });
const descriptionListLabelPosition = variant.enum(['start', 'top'], { default: 'start' });

/**
 * Semantic key/value display chrome for `<dl>` / `<dt>` / `<dd>` pairs. Pair with
 * the React `DescriptionList` compound, which drives variant data attributes on
 * the slots and assigns the `columns` CSS variable for numeric column counts.
 *
 * The `<dl>` (`list`) holds only the term/description groups; the title and the
 * Show more toggle sit beside it inside `root`.
 *
 * ```tsx
 * const s = descriptionList({ columns: 'single', labelPosition: 'start' });
 * <div className={s.root.className}>
 *   <div className={s.title.className} id="details">Details</div>
 *   <dl className={s.list.className} aria-labelledby="details">
 *     <div className={s.item.className}>
 *       <dt className={s.term.className}>Owner</dt>
 *       <dd className={s.details.className}>Ada</dd>
 *     </div>
 *   </dl>
 * </div>
 * ```
 */
export const descriptionList = typestyles.recipe({
  name: 'description-list',
  layer: 'components',
  slots: ['root', 'title', 'list', 'item', 'term', 'details', 'toggle'],
  variants: {
    columns: descriptionListColumns,
    labelPosition: descriptionListLabelPosition,
  },
  vars: {
    termColor: { ...atProperty.color, value: t.color.text.secondary.var },
    detailsColor: { ...atProperty.color, value: t.color.text.primary.var },
    gap: { ...atProperty.length, value: t.space.md.var },
    termWidth: { ...atProperty.length, value: '8rem' },
    columns: { ...atProperty.integer, value: '2' },
  },
  styles: ({ vars }) => {
    return {
      base: {
        root: {
          display: 'grid',
          gap: vars.gap.var,
        },
        title: {
          margin: 0,
          fontSize: t.fontSize.sm.var,
          fontWeight: t.fontWeight.semibold.var,
          color: vars.termColor.var,
        },
        list: {
          display: 'grid',
          gap: vars.gap.var,
          margin: 0,
        },
        item: {
          display: 'grid',
          gap: t.space.xxs.var,
          minWidth: 0,
        },
        term: {
          margin: 0,
          fontSize: t.fontSize.sm.var,
          fontWeight: t.fontWeight.medium.var,
          color: vars.termColor.var,
        },
        details: {
          margin: 0,
          fontSize: t.fontSize.sm.var,
          color: vars.detailsColor.var,
          minWidth: 0,
        },
        toggle: {
          justifySelf: 'start',
        },
      },
      variants: {
        columns: {
          single: {
            list: { gridTemplateColumns: '1fr' },
          },
          multi: {
            list: {
              gridTemplateColumns: `repeat(${vars.columns.var}, minmax(0, 1fr))`,
            },
          },
        },
        labelPosition: {
          start: {
            item: {
              gridTemplateColumns: `${vars.termWidth.var} 1fr`,
              alignItems: 'baseline',
            },
          },
          top: {
            item: {
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
            },
          },
        },
      },
    };
  },
});

/** Visual props derived from the schema. */
export type DescriptionListVariantProps = RecipeVariants<typeof descriptionList>;
