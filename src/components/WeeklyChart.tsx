import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { ChristmasFriend, SNOW_ROOM, SnowCaps } from '@/components/Christmas';
import { RatingBadge } from '@/components/RatingBadge';
import { PhotoCover } from '@/components/PhotoCover';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, palette, radius, spacing } from '@/theme/tokens';
import type { ChartEntry } from '@/types/models';
import { chartMovement, chartWeekRange, leaderNote, movementPhrase, type Movement } from '@/utils/chart';
import { deepen, ensureContrast, mixColors } from '@/utils/color';
import { formatRating } from '@/utils/rating';

type Props = {
  /** This week's chart, best first. Empty or still loading: `children` shows under the header. */
  entries: ChartEntry[] | undefined;
  onOpen: (entry: ChartEntry) => void;
  onOpenMap: (entry: ChartEntry) => void;
  onSeeAll: () => void;
  /** Loading, error or empty state. */
  children?: ReactNode;
};

const SPOTLIGHT_COVER_HEIGHT = 164;
const CARD_WIDTH = 150;

/*
 * "Top 10" in the tile, centred on the letters themselves (from the top of the "T" to the foot of
 * the "10") rather than on their text boxes, both ways.
 * DM Sans Bold, per em (read from the font file): 0.992 above the baseline, 0.31 below, capitals
 * and digits 0.7 tall. Each line is given exactly the font's own height (1.302 em), so there is no
 * spare height for iOS and Android to share out differently, and the baseline sits 0.992 em below
 * the line's top on both. A text box keeps room for descenders that "10" doesn't have, so centring
 * the boxes would leave the letters high; TILE_NUDGE moves them down by the difference. The tile
 * centres on its face, above the darker bottom edge.
 */
const TILE_SIZE = 64;
const naturalLine = (fontSize: number) => ({ fontSize, lineHeight: fontSize * (0.992 + 0.31) });
const TILE_TOP = naturalLine(15);
const TILE_TEN = naturalLine(26);
const TILE_OVERLAP = 8; // "10" tucks up under "Top", leaving about 4 between them
const baselineFromTop = ({ fontSize, lineHeight }: { fontSize: number; lineHeight: number }) =>
  lineHeight / 2 + ((0.992 - 0.31) / 2) * fontSize;
const tileInkTop = baselineFromTop(TILE_TOP) - 0.7 * TILE_TOP.fontSize; // top of the "T"
const tileInkBottom = TILE_TOP.lineHeight - TILE_OVERLAP + baselineFromTop(TILE_TEN); // foot of "10"
const tileBoxHeight = TILE_TOP.lineHeight + TILE_TEN.lineHeight - TILE_OVERLAP;
const TILE_NUDGE = (tileBoxHeight - tileInkBottom - tileInkTop) / 2;

/**
 * Home's weekly Top 10, after music charts: a small "Top 10" tile beside the title and the week's
 * dates, the number one in a dark spotlight card, and the rest in a row that scrolls sideways.
 * Each place shows how it moved since last week's chart.
 */
export function WeeklyChart({ entries, onOpen, onOpenMap, onSeeAll, children }: Props) {
  const ready = !!entries && entries.length > 0;
  const [leader, ...rest] = entries ?? [];

  return (
    <View style={styles.chart}>
      <ChartHeader
        subtitle={ready ? chartWeekRange(leader.week_start) : 'Updated Mondays'}
        onSeeAll={ready ? onSeeAll : undefined}
      />
      {ready ? (
        <>
          <Spotlight entry={leader} onOpen={onOpen} onOpenMap={onOpenMap} />
          {rest.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.bleed}
              contentContainerStyle={styles.row}>
              {rest.map((e) => (
                <ChartCard key={e.restaurant_id} entry={e} onPress={() => onOpen(e)} />
              ))}
            </ScrollView>
          )}
        </>
      ) : (
        children
      )}
    </View>
  );
}

/** The tile, "Top rated this week" over the week's dates, and See all on the right, which opens Restaurants. */
function ChartHeader({ subtitle, onSeeAll }: { subtitle: string; onSeeAll?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.header}>
      {/* The chart's cover, a sticker like the app's filled buttons. Decoration: the title beside
          it says the same. */}
      <View
        style={[styles.tile, { backgroundColor: colors.accent, borderBottomColor: deepen(colors.accent, 0.22) }]}
        accessible={false}
        importantForAccessibility="no-hide-descendants">
        <View style={styles.tileText}>
          <AppText accessible={false} style={[styles.tileTop, { color: colors.onAccent }]}>
            Top
          </AppText>
          <AppText accessible={false} style={[styles.tileTen, { color: colors.onAccent }]}>
            10
          </AppText>
        </View>
      </View>

      <View style={styles.titles}>
        <AppText variant="heading" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
          Top rated this week
        </AppText>
        <AppText variant="caption" color="textSecondary">
          {subtitle}
        </AppText>
      </View>

      {/* "See all" (user request 2026-12-17), in the accent like the other sections' links. */}
      {onSeeAll && (
        <Pressable
          onPress={onSeeAll}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="See all restaurants"
          style={({ pressed }) => pressed && styles.pressed}>
          <AppText variant="label" style={{ color: colors.accentText }}>
            See all
          </AppText>
        </Pressable>
      )}
    </View>
  );
}

/** The number one: a big cover, the score sticker, its run on top, and ways in. */
function Spotlight({
  entry,
  onOpen,
  onOpenMap,
}: {
  entry: ChartEntry;
  onOpen: (entry: ChartEntry) => void;
  onOpenMap: (entry: ChartEntry) => void;
}) {
  const { colors, scheme } = useTheme();
  // At night a raised surface, clearly lighter than the black page. By day a raised cream got lost
  // among the page and its beige cards, and the old ink-dark block was the one near-black surface on
  // the cream page; instead the card takes a light tint of the accent, with an accent edge, so it
  // belongs with the Top 10 tile and the "1" chip. Text stays at least 13:1 (details 6.5:1) for
  // every preset accent.
  const card = scheme === 'dark' ? colors.surfaceRaised : mixColors(colors.surface, colors.accent, 0.12);
  const edge = scheme === 'dark' ? card : mixColors(colors.surface, colors.accent, 0.35);
  const ink = colors.text;
  const inkSoft = colors.textSecondary;
  const note = leaderNote(entry);
  const count = entry.review_count;
  const where = [entry.city, `${count} ${count === 1 ? 'review' : 'reviews'}`].filter(Boolean).join(' · ');
  // Value shows a dash until a chart has it (charts saved from 2026-12-28 on).
  const scores = [
    ['Food', entry.avg_food],
    ['Service', entry.avg_service],
    ['Atmosphere', entry.avg_atmosphere],
    ['Value', entry.avg_value],
  ] as const;
  const scoresLine = scores.map(([label, value]) => `${label} ${formatRating(value)}`).join(' · ');
  const scoresSpoken = scores.map(([label, value]) => `${label} ${value == null ? 'not rated' : formatRating(value)}`).join(', ');
  const hasMap = entry.lat != null && entry.lng != null;

  return (
    // The card clips its corners, so its Christmas snow sits beside it, in a wrapper its size.
    <View>
      <View style={[styles.spotlight, { backgroundColor: card, borderColor: edge }]}>
        <Pressable
          onPress={() => onOpen(entry)}
          accessibilityRole="button"
          accessibilityLabel={`Number 1 this week${note ? `, ${note.toLowerCase()}` : ''}: ${entry.name}, rated ${formatRating(entry.avg_overall)}. ${where}. ${scoresSpoken}.`}
          accessibilityHint="Opens the restaurant"
          style={({ pressed }) => pressed && styles.pressed}>
          <PhotoCover
            key={entry.cover_photo_path ?? 'none'}
            path={entry.cover_photo_path}
            name={entry.name}
            letterSize={56}
            style={styles.spotlightCover}
          />
          <RatingBadge value={entry.avg_overall} size="lg" showLabel style={styles.spotlightBadge} />
          <View style={styles.spotlightBody}>
            <View style={styles.leaderLine}>
              <View style={[styles.leaderChip, { backgroundColor: colors.accent }]}>
                <AppText style={[styles.chipText, { color: colors.onAccent }]}>1</AppText>
              </View>
              <AppText style={[styles.leaderLabel, { color: ink }]}>#1 this week</AppText>
              {note && (
                <AppText variant="caption" numberOfLines={1} style={[styles.shrink, { color: inkSoft }]}>
                  · {note}
                </AppText>
              )}
            </View>
            <View>
              <AppText numberOfLines={2} style={[styles.leaderName, { color: ink }]}>
                {entry.name}
              </AppText>
              <AppText variant="caption" numberOfLines={1} style={{ color: inkSoft }}>
                {where}
              </AppText>
              {/* Four scores just fit across; a narrow phone or larger text takes a second line. */}
              <AppText variant="caption" numberOfLines={2} style={{ color: inkSoft }}>
                {scoresLine}
              </AppText>
            </View>
          </View>
        </Pressable>

        {/* The card itself opens the place, so the map is the only button. */}
        {hasMap ? (
          <View style={styles.spotlightButtons}>
            <Pressable
              onPress={() => onOpenMap(entry)}
              accessibilityRole="button"
              accessibilityLabel={`${entry.name} on the map`}
              style={({ pressed }) => [
                styles.spotButton,
                styles.outlineButton,
                { borderColor: colors.textMuted },
                pressed && styles.pressed,
              ]}>
              <Ionicons name="map-outline" size={15} color={ink} />
              <AppText style={[styles.spotButtonText, { color: ink }]}>On the map</AppText>
            </Pressable>
          </View>
        ) : (
          <View style={styles.spotlightEnd} />
        )}
      </View>
      <SnowCaps id={entry.restaurant_id} size={1.1} right rightSize={0.75} />
    </View>
  );
}

/** Numbers 2 to 10: cover, rank, movement, score, name. */
function ChartCard({ entry, onPress }: { entry: ChartEntry; onPress: () => void }) {
  const { colors } = useTheme();
  const movement = chartMovement(entry);
  const label = [
    `Number ${entry.rank}`,
    movementPhrase(movement),
    `${entry.name}, rated ${formatRating(entry.avg_overall)}`,
    entry.city,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View>
        <PhotoCover
          key={entry.cover_photo_path ?? 'none'}
          path={entry.cover_photo_path}
          name={entry.name}
          letterSize={30}
          style={styles.cardCover}
          small
        />
        <View style={styles.cardTags}>
          <View style={[styles.rankChip, { backgroundColor: colors.text }]}>
            <AppText style={[styles.chipText, { color: colors.background }]}>{entry.rank}</AppText>
          </View>
          <MovementTag movement={movement} />
        </View>
        <RatingBadge value={entry.avg_overall} size="sm" style={styles.cardBadge} />
        <SnowCaps id={entry.restaurant_id} size={0.62} right={false} />
        {/* Stands on the cover's top edge, left of the score on its corner. */}
        <ChristmasFriend id={entry.restaurant_id} right={50} />
      </View>
      <View>
        <AppText numberOfLines={1} style={styles.cardName}>
          {entry.name}
        </AppText>
        {entry.city ? (
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {entry.city}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

/** "▲2", "▼1", "NEW" or a dash, as a small tag. Read out by the card's label instead. */
function MovementTag({ movement }: { movement: Movement }) {
  const { colors } = useTheme();
  if (!movement) return null;
  const bg = colors.surface;
  const tone =
    movement.kind === 'up'
      ? ensureContrast(palette.green, bg)
      : movement.kind === 'down'
        ? ensureContrast(palette.red, bg)
        : movement.kind === 'new'
          ? ensureContrast(colors.accent, bg)
          : colors.textMuted;
  const icon = movement.kind === 'up' ? 'caret-up' : movement.kind === 'down' ? 'caret-down' : movement.kind === 'same' ? 'remove' : null;
  const text = movement.kind === 'up' || movement.kind === 'down' ? String(movement.by) : movement.kind === 'new' ? 'NEW' : null;

  return (
    <View style={[styles.moveTag, { backgroundColor: bg }]} importantForAccessibility="no-hide-descendants">
      {icon && <Ionicons name={icon} size={11} color={tone} />}
      {text && <AppText style={[styles.moveText, { color: tone }]}>{text}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: spacing.md },
  pressed: { opacity: 0.85 },
  shrink: { flexShrink: 1 },

  // The tile takes the height of the text beside it (the row stretches it), so their tops and
  // bottoms line up whatever the font size.
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    borderRadius: 14,
    borderBottomWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // No letter spacing and no Android font padding, so the measurements above hold.
  tileText: { alignItems: 'center', transform: [{ translateY: TILE_NUDGE }] },
  tileTop: { fontFamily: fonts.bold, ...TILE_TOP, textAlign: 'center', includeFontPadding: false },
  tileTen: {
    fontFamily: fonts.bold,
    ...TILE_TEN,
    marginTop: -TILE_OVERLAP,
    textAlign: 'center',
    includeFontPadding: false,
  },
  titles: { flex: 1, gap: 1 },

  spotlight: { borderRadius: radius.lg, borderWidth: 1.5, overflow: 'hidden' },
  spotlightCover: { width: '100%', height: SPOTLIGHT_COVER_HEIGHT },
  spotlightBadge: { position: 'absolute', right: 14, top: SPOTLIGHT_COVER_HEIGHT - 20 },
  spotlightBody: { paddingHorizontal: spacing.lg, paddingTop: 14, gap: 10 },
  leaderLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingRight: 84 },
  leaderChip: { width: 26, height: 26, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  leaderLabel: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  leaderName: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  spotlightButtons: { padding: spacing.lg, paddingTop: spacing.md },
  spotlightEnd: { height: spacing.lg },
  spotButton: {
    minHeight: 44,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  outlineButton: { borderWidth: 1 },
  spotButtonText: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19 },

  // The row pads its top for Christmas snow on the covers, and takes it back so nothing moves.
  bleed: { marginHorizontal: -spacing.lg, marginTop: -SNOW_ROOM },
  row: { paddingHorizontal: spacing.lg, paddingTop: SNOW_ROOM, gap: spacing.md },
  card: { width: CARD_WIDTH, gap: 6 },
  cardCover: { width: CARD_WIDTH, height: 100, borderRadius: radius.md, overflow: 'hidden' },
  cardTags: { position: 'absolute', left: spacing.sm, bottom: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  rankChip: {
    minWidth: 26,
    height: 26,
    paddingHorizontal: 6,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 19, fontVariant: ['tabular-nums'] },
  moveTag: {
    height: 20,
    paddingHorizontal: 6,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  moveText: { fontFamily: fonts.bold, fontSize: 10, lineHeight: 12, letterSpacing: 0.3 },
  cardBadge: { position: 'absolute', right: spacing.sm, top: spacing.sm },
  cardName: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19 },
});
