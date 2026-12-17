import { lazy, Suspense, type ComponentType } from 'react';
import { defaultIcons } from '@var-ui/icons';
import { IconProvider } from '@var-ui/react';

const modules = import.meta.glob<{ default: ComponentType }>('./*/react.tsx');

const cache = new Map<string, ComponentType>();

function templateComponent(slug: string): ComponentType | null {
  const load = modules[`./${slug}/react.tsx`];
  if (!load) {
    return null;
  }
  let component = cache.get(slug);
  if (!component) {
    component = lazy(load);
    cache.set(slug, component);
  }
  return component;
}

/** Full-page preview of one React template, rendered client-side in the preview iframe. */
export default function TemplateReactIsland({ slug }: { slug: string }) {
  const Template = templateComponent(slug);
  if (!Template) {
    return null;
  }
  return (
    <IconProvider icons={defaultIcons}>
      <Suspense fallback={null}>
        <Template />
      </Suspense>
    </IconProvider>
  );
}
