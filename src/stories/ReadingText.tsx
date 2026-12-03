import { useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';

import { colors, fonts } from '@/theme';

/** How long reading a page's words takes at a calm pace for a young reader, in ms. */
export function readingTime(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(14000, Math.max(3500, 1500 + words * 450));
}

/**
 * A page's words, with the word being read lit up. `progress` (0..1) is how far through the page the
 * reading is; words light up in proportion to their length, so longer words get a little more time.
 */
export function ReadingText({ text, progress, fontSize }: { text: string; progress: number | null; fontSize: number }) {
  const words = useMemo(() => {
    const total = text.replace(/\s+/g, '').length || 1;
    const out: { part: string; start: number; end: number; space: boolean }[] = [];
    for (const part of text.split(/(\s+)/)) {
      const space = /^\s+$/.test(part);
      const start = out.length > 0 ? out[out.length - 1].end : 0;
      out.push({ part, start, end: space ? start : start + part.length / total, space });
    }
    return out;
  }, [text]);

  return (
    <Text style={[s.text, { fontSize, lineHeight: Math.round(fontSize * 1.45) }]}>
      {words.map((w, i) =>
        w.space ? (
          w.part
        ) : (
          <Text
            key={i}
            style={progress !== null && progress >= w.start && progress < w.end + 0.0001 ? s.now : progress !== null && progress >= w.end ? s.read : null}
          >
            {w.part}
          </Text>
        ),
      )}
    </Text>
  );
}

const s = StyleSheet.create({
  text: { fontFamily: fonts.medium, color: colors.ink },
  now: { backgroundColor: colors.sun, color: colors.ink, borderRadius: 6 },
  read: { color: colors.primary },
});
