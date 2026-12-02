import { atProperty, variant, type RecipeVariants } from 'typestyles';
import { typestyles } from '../runtime';
import { designTokens as t } from '../tokens';
import { border, borderSide } from '../internal/border';
import { density } from '../shared/variantAxes';

const tableDividers = variant.enum(['rows', 'columns', 'grid', 'none'], { default: 'rows' });
const tableTextOverflow = variant.enum(['wrap', 'truncate'], { default: 'wrap' });
const tableLayout = variant.enum(['auto', 'fixed'], { default: 'auto' });
const tableIsStriped = variant.boolean({ default: false });
const tableHighlightOnHover = variant.boolean({ default: false });
const tableBordered = variant.boolean({ default: false });
const tableStickyHeader = variant.boolean({ default: false });
/**
 * `auto`: the root scrolls a table wider than it (and, given a height, its rows).
 * `visible`: the root is not a scroll container, so a `stickyHeader` pins to the page or an
 * ancestor scroller instead (`overflow-x: auto` also makes the root a vertical scrollport).
 */
const tableOverflow = variant.enum(['auto', 'visible'], { default: 'auto' });

/**
 * Presentational semantic `<table>` chrome for admin data grids. Pair with the
 * React `Table` compound, which drives variant data attributes and renders
 * dual API (compound children or `columns`/`data`). Sort, selection, and
 * pagination are caller-composed via `useTableSort` / `useTableSelection` /
 * `useTablePagination` — this recipe carries no interactive state.
 *
 * ```tsx
 * const s = table({ density: 'compact', dividers: 'rows', stickyHeader: true });
 * <div className={s.root.className}>
 *   <table className={s.table.className}>
 *     <thead className={s.header.className}>
 *       <tr className={s.row.className}>
 *         <th className={s.headerCell.className}>Name</th>
 *       </tr>
 *     </thead>
 *   </table>
 * </div>
 * ```
 */
export const table = typestyles.recipe({
  name: 'table',
  layer: 'components',
  slots: [
    'root',
    'table',
    'caption',
    'header',
    'headerCell',
    'resizeHandle',
    'body',
    'row',
    'cell',
    'footer',
    'empty',
    'sortButton',
    'column',
  ],
  variants: {
    density,
    dividers: tableDividers,
    striped: tableIsStriped,
    highlightOnHover: tableHighlightOnHover,
    bordered: tableBordered,
    stickyHeader: tableStickyHeader,
    textOverflow: tableTextOverflow,
    layout: tableLayout,
    overflow: tableOverflow,
  },
  vars: {
    headerBg: { ...atProperty.color, value: t.color.background.surface.var },
    headerColor: { ...atProperty.color, value: t.color.text.secondary.var },
    bodyColor: { ...atProperty.color, value: t.color.text.primary.var },
    captionColor: { ...atProperty.color, value: t.color.text.secondary.var },
    borderColor: { ...atProperty.color, value: t.color.border.default.var },
    stripeBg: { ...atProperty.color, value: t.color.background.subtle.var },
    hoverBg: { ...atProperty.color, value: t.color.background.elevated.var },
    cellPaddingY: { ...atProperty.length, value: t.space.xs.var },
    cellPaddingX: { ...atProperty.length, value: t.space.sm.var },
    columnWidth: { syntax: '*', value: 'auto' },
    /**
     * Minimum inline size of the `<table>`. Below it the root scrolls horizontally instead of
     * squeezing columns. Any CSS `min-width` value (`48rem`, `max-content`).
     */
    minWidth: { syntax: '*', value: 'auto' },
  },
  styles: ({ vars }) => {
    const rowDivider = {
      header: borderSide('block-end', vars.borderColor.var),
      row: borderSide('block-end', vars.borderColor.var),
      footer: borderSide('block-start', vars.borderColor.var),
    };
    const columnDivider = {
      headerCell: {
        '&:not(:last-child)': {
          ...borderSide('inline-end', vars.borderColor.var),
        },
      },
      cell: {
        '&:not(:last-child)': {
          ...borderSide('inline-end', vars.borderColor.var),
        },
      },
    };
    return {
      base: {
        root: {
          position: 'relative',
          width: '100%',
          overflowX: 'auto',
        },
        table: {
          // Own the display: inside `Prose`, bare tables become scrollable blocks.
          display: 'table',
          width: '100%',
          minWidth: vars.minWidth.var,
          borderCollapse: 'collapse',
          fontSize: t.fontSize.sm.var,
          color: vars.bodyColor.var,
        },
        caption: {
          captionSide: 'top',
          textAlign: 'start',
          padding: `${t.space.xs.var} ${vars.cellPaddingX.var}`,
          fontSize: t.fontSize.sm.var,
          fontWeight: t.fontWeight.medium.var,
          color: vars.captionColor.var,
        },
        header: {},
        headerCell: {
          width: vars.columnWidth.var,
          position: 'relative',
          textAlign: 'start',
          fontWeight: t.fontWeight.semibold.var,
          fontSize: t.fontSize.sm.var,
          color: vars.headerColor.var,
          backgroundColor: vars.headerBg.var,
          padding: `${vars.cellPaddingY.var} ${vars.cellPaddingX.var}`,
          verticalAlign: 'middle',
          '&[data-align="center"]': { textAlign: 'center' },
          '&[data-align="end"]': { textAlign: 'end' },
        },
        resizeHandle: {
          position: 'absolute',
          top: 0,
          insetInlineEnd: 0,
          bottom: 0,
          display: 'flex',
          alignItems: 'stretch',
          transform: 'translateX(50%)',
          '[dir="rtl"] &': { transform: 'translateX(-50%)' },
          zIndex: t.zIndex.lifted.var,
        },
        body: {},
        row: {},
        cell: {
          padding: `${vars.cellPaddingY.var} ${vars.cellPaddingX.var}`,
          color: vars.bodyColor.var,
          // A row-header `th` in the body is still a body cell: undo the UA's centred `th`.
          // Mixed-height rows center their content.
          textAlign: 'start',
          verticalAlign: 'middle',
          '&[data-align="center"]': { textAlign: 'center' },
          '&[data-align="end"]': { textAlign: 'end' },
        },
        footer: {
          fontWeight: t.fontWeight.medium.var,
          color: vars.headerColor.var,
        },
        empty: {
          padding: t.space.xxxl.var,
          textAlign: 'center',
          color: vars.captionColor.var,
        },
        sortButton: {
          display: 'inline-flex',
          alignItems: 'center',
          gap: t.space.xxs.var,
          background: 'none',
          border: 'none',
          padding: 0,
          margin: 0,
          font: 'inherit',
          color: 'inherit',
          cursor: 'pointer',
        },
        column: {
          width: vars.columnWidth.var,
        },
      },
      variants: {
        density: {
          compact: {
            headerCell: {
              [vars.cellPaddingY.name]: t.space.xxs.var,
              [vars.cellPaddingX.name]: t.space.xs.var,
            },
            cell: {
              [vars.cellPaddingY.name]: t.space.xxs.var,
              [vars.cellPaddingX.name]: t.space.xs.var,
            },
          },
          balanced: {},
          spacious: {
            headerCell: {
              [vars.cellPaddingY.name]: t.space.sm.var,
              [vars.cellPaddingX.name]: t.space.md.var,
            },
            cell: {
              [vars.cellPaddingY.name]: t.space.sm.var,
              [vars.cellPaddingX.name]: t.space.md.var,
            },
          },
        },
        dividers: {
          rows: rowDivider,
          columns: columnDivider,
          grid: { ...rowDivider, ...columnDivider },
          none: {},
        },
        striped: {
          true: { row: { '&:nth-of-type(even)': { backgroundColor: vars.stripeBg.var } } },
          false: {},
        },
        highlightOnHover: {
          true: { row: { '&:hover': { backgroundColor: vars.hoverBg.var } } },
          false: {},
        },
        bordered: {
          true: {
            // The root is the scrollport, so it carries the frame: the radius clips the header
            // fill and rows, and the border stays put while the table scrolls inside it.
            root: {
              ...border(vars.borderColor.var),
              borderRadius: t.radius.lg.var,
            },
            // The frame closes the table, so the last body row drops its own divider.
            row: { 'tbody > &:last-child': { borderBlockEndWidth: 0 } },
          },
          false: {},
        },
        stickyHeader: {
          true: {
            headerCell: {
              position: 'sticky',
              top: 0,
              zIndex: t.zIndex.raised.var,
              backgroundColor: vars.headerBg.var,
            },
          },
          false: {},
        },
        textOverflow: {
          wrap: {},
          truncate: {
            headerCell: {
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              maxWidth: 0,
            },
            cell: {
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              maxWidth: 0,
            },
          },
        },
        layout: {
          auto: {},
          fixed: { table: { tableLayout: 'fixed' } },
        },
        overflow: {
          auto: {},
          visible: { root: { overflowX: 'visible' } },
        },
      },
    };
  },
});

/** Visual props derived from the schema. */
export type TableVariantProps = RecipeVariants<typeof table>;
