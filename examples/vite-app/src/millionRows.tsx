// RFC 0461 proof of concept (rfcs/0461-table-at-scale.md, use case 2). Run `vp dev` in this
// folder and open /million-rows.html. The PoC is not exported from @var-ui/react, so it is
// imported from source by path.
import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { defaultIcons } from '@var-ui/icons';
import {
  Button,
  DesignSystemProvider,
  HStack,
  Heading,
  IconProvider,
  Stack,
  Text,
} from '@var-ui/react';
import {
  AuditLogDemo,
  createMockAuditApi,
} from '../../../packages/react/src/experimental/table-poc';
import { COLOR_MODE } from './colorModeConfig';

const SIZES = [10_000, 1_000_000, 10_000_000] as const;
const LATENCIES = [0, 150, 600] as const;

function Page() {
  const [rowCount, setRowCount] = useState<number>(1_000_000);
  const [latency, setLatency] = useState<number>(150);
  // A new API (and a fresh table) for each size; latency changes in place.
  const api = useMemo(() => createMockAuditApi({ rowCount, latency }), [rowCount]);
  api.setLatency(latency);

  return (
    <Stack gap="md" style={{ padding: '1.5rem', maxInlineSize: '72rem', marginInline: 'auto' }}>
      <Heading level={1} size="lg">
        RFC 0461 proof of concept: {rowCount.toLocaleString('en-US')} rows
      </Heading>
      <Text size="sm">
        Things to try: drag the scrollbar thumb to the middle and to the end; scroll with the wheel
        or trackpad across long distances; click inside the table and press End, Home, Page Down;
        tick a row's checkbox and scroll far away and back (focus should stay); select all, then
        untick one row; sort by time.
      </Text>
      <HStack gap="sm" wrap>
        <Text size="sm">Rows:</Text>
        {SIZES.map((n) => (
          <Button
            key={n}
            size="sm"
            appearance={n === rowCount ? 'solid' : 'subtle'}
            aria-pressed={n === rowCount}
            onClick={() => setRowCount(n)}
          >
            {n.toLocaleString('en-US')}
          </Button>
        ))}
        <Text size="sm">Latency:</Text>
        {LATENCIES.map((ms) => (
          <Button
            key={ms}
            size="sm"
            appearance={ms === latency ? 'solid' : 'subtle'}
            aria-pressed={ms === latency}
            onClick={() => setLatency(ms)}
          >
            {ms} ms
          </Button>
        ))}
      </HStack>
      <AuditLogDemo key={rowCount} api={api} height="60vh" debug />
    </Stack>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DesignSystemProvider applyToDocument {...COLOR_MODE}>
      <IconProvider icons={defaultIcons}>
        <Page />
      </IconProvider>
    </DesignSystemProvider>
  </StrictMode>,
);
