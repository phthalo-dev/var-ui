import type { Catalog, GuideRecord } from '../types';

export function listGuides(catalog: Catalog): string {
  if (catalog.guides.length === 0) {
    return '';
  }
  return `${catalog.guides
    .map((record) => `${record.title}\t${record.id}\t${record.docsPath}`)
    .join('\n')}\n`;
}

export function formatGuide(record: GuideRecord): string {
  return record.markdown.endsWith('\n') ? record.markdown : `${record.markdown}\n`;
}
