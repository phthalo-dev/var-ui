import { useCallback, useMemo, useState } from 'react';
import { hexToHsv, hsvToHex, normalizeHex, type Hsv } from './convert';

export type UseColorValueOptions = {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  withAlpha?: boolean;
};

/** The HSV the picker last set, and the hex it produced. */
type Picked = { hex: string; hsv: Hsv };

export function useColorValue({
  value,
  defaultValue = '#228be6',
  onChange,
  withAlpha = false,
}: UseColorValueOptions) {
  const isControlled = value !== undefined;
  const [uncontrolled, setUncontrolled] = useState(defaultValue);
  const color = isControlled ? value : uncontrolled;
  const [picked, setPicked] = useState<Picked | null>(null);

  // A hex cannot hold the hue of black or a grey, or the saturation of black. While the value
  // is still the hex the picker produced, the picked HSV is the truth. Any other value (typed,
  // a swatch, or changed from outside) is converted afresh.
  const hsv = useMemo(
    () =>
      picked && picked.hex === normalizeHex(color) ? picked.hsv : hexToHsv(color, defaultValue),
    [picked, color, defaultValue],
  );

  const setColor = useCallback(
    (next: string) => {
      const normalized = normalizeHex(next);
      if (!isControlled) {
        setUncontrolled(normalized);
      }
      onChange?.(normalized);
    },
    [isControlled, onChange],
  );

  const setHsv = useCallback(
    (next: Hsv) => {
      const hex = normalizeHex(hsvToHex(next, withAlpha));
      setPicked({ hex, hsv: next });
      setColor(hex);
    },
    [setColor, withAlpha],
  );

  return { color, hsv, setColor, setHsv };
}
