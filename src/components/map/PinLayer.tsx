import { useEffect, useMemo, useState } from 'react';

import { GroupMarker, ScoreMarker } from '@/components/map/ScoreMarker';
import { useMapViewport } from '@/components/map/ThemedMap';
import { regionFitting, type LatLng } from '@/utils/geo';
import { coveredBy, fanOut, groupPins, isStacked, type MapPin, type PinGroup } from '@/utils/pinGroups';

/** A pin as a screen describes it: where, its score, how it looks, and what tapping it does. */
export type LayerPin = MapPin & {
  selected?: boolean;
  /** A name tag under the pin (the selected one). */
  label?: string;
  /** On the user's watchlist (see `useWatchedIds`). */
  watched?: boolean;
  accessibilityLabel: string;
  onPress: () => void;
};

/** A stacked group fanned out round its spot. */
type Fanned = { keys: string[]; spots: LatLng[] };

/**
 * The pins on a `ThemedMap`, with the same behaviour on every map: pins that would overlap at this
 * zoom become one group sticker; tapping a group zooms in to about two blocks, or, for places in
 * one building (which zooming can't split), fans them out in a ring. Several stacks can be open;
 * all fold when the zoom changes or the map is tapped. Selected pins are never grouped, and pins a
 * selected sticker would cover shrink to dots where they are (as Google and Apple Maps do), rather
 * than hide or move; they return to full pins when deselected or zoomed apart.
 */
export function PinLayer({ pins }: { pins: LayerPin[] }) {
  const { region, size, animateToRegion, onMapPress } = useMapViewport();
  const [fanned, setFanned] = useState<{ stacks: Fanned[]; latitudeDelta: number } | null>(null);

  useEffect(() => onMapPress(() => setFanned(null)), [onMapPress]);
  // Fanned stacks fold once the zoom changes; small nudges keep them open.
  if (fanned && Math.abs(region.latitudeDelta - fanned.latitudeDelta) / fanned.latitudeDelta > 0.1) {
    setFanned(null);
  }

  const fannedPins = useMemo(
    () =>
      (fanned?.stacks ?? []).flatMap((stack) =>
        stack.keys.flatMap((k, i) => pins.filter((p) => p.key === k).map((pin) => ({ pin, at: stack.spots[i] }))),
      ),
    [fanned, pins],
  );
  const { groups, dots } = useMemo(() => {
    const spread = new Set(fanned?.stacks.flatMap((stack) => stack.keys));
    const rest = pins.filter((p) => !spread.has(p.key));
    if (!size) {
      const single = rest.map((p): PinGroup<LayerPin> => ({ ...p, members: [p], best: p.score }));
      return { groups: single, dots: [] };
    }
    const selected = rest.filter((p) => p.selected);
    const covered = coveredBy(
      rest.filter((p) => !p.selected),
      selected,
      region,
      size,
    );
    const shown = rest.filter((p) => !covered.has(p.key));
    const alone = new Set(selected.map((p) => p.key));
    return {
      groups: groupPins(shown, region, size, { alone }),
      dots: rest.filter((p) => covered.has(p.key)),
    };
  }, [pins, region, size, fanned]);

  const openGroup = (g: PinGroup<LayerPin>) => {
    if (!size) return;
    if (isStacked(g)) {
      const stack = { keys: g.members.map((m) => m.key), spots: fanOut(g, g.members.length, region, size) };
      setFanned((open) => ({
        stacks: [...(open?.stacks ?? []), stack],
        latitudeDelta: open?.latitudeDelta ?? region.latitudeDelta,
      }));
      return;
    }
    // About two blocks across: enough to split the group while keeping the streets around it.
    const fit = regionFitting(g.members, 0.35);
    if (fit) animateToRegion(fit, 350);
  };

  const marker = (pin: LayerPin, at?: LatLng, dot = false) => (
    <ScoreMarker
      key={pin.key}
      point={at ?? pin}
      score={pin.score}
      selected={pin.selected}
      label={pin.label}
      watched={pin.watched}
      dot={dot}
      accessibilityLabel={pin.accessibilityLabel}
      onPress={pin.onPress}
    />
  );

  return (
    <>
      {dots.map((pin) => marker(pin, undefined, true))}
      {fannedPins.map(({ pin, at }) => marker(pin, at))}
      {groups.map((g) => {
        if (g.members.length === 1) return marker(g.members[0]);
        const reviewed = g.members.filter((m) => m.score != null).length;
        const watched = g.members.filter((m) => m.watched).length;
        return (
          <GroupMarker
            key={`group-${g.key}`}
            point={g}
            count={g.members.length}
            best={g.best}
            watched={watched > 0}
            accessibilityLabel={`${g.members.length} places here${reviewed ? `, ${reviewed} reviewed, best ${g.best?.toFixed(1)}` : ''}${watched ? `, ${watched} on your watchlist` : ''}. ${isStacked(g) ? 'Show them all.' : 'Zoom in.'}`}
            onPress={() => openGroup(g)}
          />
        );
      })}
    </>
  );
}
