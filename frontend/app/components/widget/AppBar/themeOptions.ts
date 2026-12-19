import {Contrast, Eclipse, Leaf, Moon, MoonStar, ScrollText, Sun, Trees} from 'lucide-react';
import type {ComponentType} from 'react';

import type {ReaderTheme} from '@API/Proxy/types';

export const THEME_ORDER: readonly ReaderTheme[] = [
  'light',
  'sepia',
  'green',
  'contrast',
  'night',
  'midnight',
  'forest',
  'oled'
];

export const THEME_ICONS: Record<ReaderTheme, ComponentType<{className?: string}>> = {
  light: Sun,
  sepia: ScrollText,
  green: Leaf,
  contrast: Contrast,
  night: Moon,
  midnight: MoonStar,
  forest: Trees,
  oled: Eclipse
};
