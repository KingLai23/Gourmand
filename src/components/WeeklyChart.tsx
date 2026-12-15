import type { ImageStyle } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { AppText } from '@/components/AppText';
import { RatingBadge } from '@/components/RatingBadge';
import { ReviewPhoto } from '@/components/ReviewPhoto';
import { useTheme } from '@/theme/ThemeProvider';
import { darkColors, fonts, lightColors, palette, radius, spacing } from '@/theme/tokens';
import type { ChartEntry } from '@/types/models';
import { chartMovement, chartSubtitle, leaderNote, movementPhrase, type Movement } from '@/utils/chart';
import { deepen, ensureContrast } from '@/utils/color';
import { monogram } from '@/utils/monogram';
import { formatRating } from '@/utils/rating';

type Props = {
  /** This week's chart, best first. Empty or still loading: `children` shows under the header. */
  entries: ChartEntry[] | undefined;
  onOpen: (entry: ChartEntry) => void;
  onOpenMap: (entry: ChartEntry) => void;
  onSeeAll: () => void;
  onShowOnMap: () => void;
  /** Loading, error or empty state. */
  children?: ReactNode;
};

const SPOTLIGHT_COVER_HEIGHT = 164;
const CARD_WIDTH = 150;

/*
 * "Top 10" in the tile, centred on the letters themselves rather than on their text boxes.
 * DM Sans Bold, per em (read from the font file): 0.992 above the baseline, 0.31 below, capitals
 * and digits 0.7 tall. React Native shares a line's spare height evenly above and below, so the
 * baseline sits lineHeight / 2 + 0.341 × fontSize below the line's top. A text box keeps room for
 * descenders that "10" doesn't have, so centring the boxes leaves the letters high; TILE_NUDGE
 * moves them down by the difference.
 */
const TILE_TOP = { fontSize: 22, lineHeight: 26 }; // room below for the tail of the "p"
const TILE_TEN = { fontSize: 50, lineHeight: 50 };
const TILE_OVERLAP = 4; // "10" tucks up under "Top"
const baselineFromTop = ({ fontSize, lineHeight }: { fontSize: number; lineHeight: number }) =>
  lineHeight / 2 + ((0.992 - 0.31) / 2) * fontSize;
const tileInkTop = baselineFromTop(TILE_TOP) - 0.7 * TILE_TOP.fontSize; // top of the "T"
const tileInkBottom = TILE_TOP.lineHeight - TILE_OVERLAP + baselineFromTop(TILE_TEN); // foot of "10"
const tileBoxHeight = TILE_TOP.lineHeight + TILE_TEN.lineHeight - TILE_OVERLAP;
const TILE_NUDGE = (tileBoxHeight - tileInkBottom - tileInkTop) / 2;

/**
 * Home's weekly Top 10, after music charts: a "Top 10" cover beside the title, the number one in a
 * dark spotlight card, and the rest in a row that scrolls sideways. Each place shows how it moved
 * since last week's chart.
 */
export function WeeklyChart({ entries, onOpen, onOpenMap, onSeeAll, onShowOnMap, children }: Props) {
  const ready = !!entries && entries.length > 0;
  const [leader, ...rest] = entries ?? [];
  const mappable = ready && entries.some((e) => e.lat != null && e.lng != null);

  return (
    <View style={styles.chart}>
      <ChartHeader
        subtitle={ready ? chartSubtitle(entries) : 'Updated Mondays'}
        onSeeAll={ready ? onSeeAll : undefined}
        onShowOnMap={mappable ? onShowOnMap : undefined}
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

function ChartHeader({
  subtitle,
  onSeeAll,
  onShowOnMap,
}: {
  subtitle: string;
  onSeeAll?: () => void;
  onShowOnMap?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.header}>
      {/* The chart's cover. Decoration: the title beside it says the same. */}
      <View
        style={[styles.tile, { backgroundColor: colors.accent }]}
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

      <View style={styles.headerText}>
        <View style={styles.titles}>
          <AppText variant="overline" color="textMuted">
            Weekly chart
          </AppText>
          <AppText variant="heading" accessibilityRole="header">
            Top rated this week
          </AppText>
          <AppText variant="caption" color="textMuted">
            {subtitle}
          </AppText>
        </View>

        {/* Always takes its height, so the header (and the tile, which matches it) doesn't jump
            when the chart arrives. */}
        <View style={styles.actions}>
          {onSeeAll && (
            <Pressable
              onPress={onSeeAll}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="See all restaurants"
              style={({ pressed }) => [styles.seeAll, { backgroundColor: colors.text, opacity: pressed ? 0.8 : 1 }]}>
              <AppText style={[styles.seeAllText, { color: colors.background }]}>See all</AppText>
            </Pressable>
          )}
          {onShowOnMap && (
            <Pressable
              onPress={onShowOnMap}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Show this week’s Top 10 on the map"
              style={({ pressed }) => [
                styles.mapButton,
                { borderColor: colors.border, backgroundColor: pressed ? colors.surfaceRaised : colors.surface },
              ]}>
              <Ionicons name="map-outline" size={16} color={colors.text} />
            </Pressable>
          )}
        </View>
      </View>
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
  // Ink-dark in light mode, like a spotlight on the page; a raised surface at night.
  const card = scheme === 'dark' ? colors.surfaceRaised : colors.text;
  const ink = darkColors.text;
  const inkSoft = darkColors.textSecondary;
  const note = leaderNote(entry);
  const count = entry.review_count;
  const where = [entry.city, `${count} ${count === 1 ? 'review' : 'reviews'}`].filter(Boolean).join(' · ');
  const scores = `Food ${formatRating(entry.avg_food)} · Service ${formatRating(entry.avg_service)} · Atmosphere ${formatRating(entry.avg_atmosphere)}`;
  const hasMap = entry.lat != null && entry.lng != null;

  return (
    <View style={[styles.spotlight, { backgroundColor: card }]}>
      <Pressable
        onPress={() => onOpen(entry)}
        accessibilityRole="button"
        accessibilityLabel={`Number 1 this week${note ? `, ${note.toLowerCase()}` : ''}: ${entry.name}, rated ${formatRating(entry.avg_overall)}. ${where}. ${scores}.`}
        accessibilityHint="Opens the restaurant"
        style={({ pressed }) => pressed && styles.pressed}>
        <Cover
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
            <AppText variant="caption" numberOfLines={1} style={{ color: inkSoft }}>
              {scores}
            </AppText>
          </View>
        </View>
      </Pressable>

      <View style={styles.spotlightButtons}>
        <Pressable
          onPress={() => onOpen(entry)}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.spotButton,
            {
              backgroundColor: ink,
              borderBottomColor: deepen(ink, 0.25),
              borderBottomWidth: pressed ? 1 : 3,
              transform: [{ translateY: pressed ? 2 : 0 }],
            },
          ]}>
          <AppText style={[styles.spotButtonText, { color: lightColors.text }]}>
            See the place
          </AppText>
        </Pressable>
        {hasMap && (
          <Pressable
            onPress={() => onOpenMap(entry)}
            accessibilityRole="button"
            accessibilityLabel={`${entry.name} on the map`}
            style={({ pressed }) => [
              styles.spotButton,
              styles.outlineButton,
              { borderColor: darkColors.textMuted },
              pressed && styles.pressed,
            ]}>
            <Ionicons name="map-outline" size={15} color={ink} />
            <AppText style={[styles.spotButtonText, { color: ink }]}>On the map</AppText>
          </Pressable>
        )}
      </View>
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
        <Cover
          key={entry.cover_photo_path ?? 'none'}
          path={entry.cover_photo_path}
          name={entry.name}
          letterSize={30}
          style={styles.cardCover}
        />
        <View style={styles.cardTags}>
          <View style={[styles.rankChip, { backgroundColor: colors.text }]}>
            <AppText style={[styles.chipText, { color: colors.background }]}>{entry.rank}</AppText>
          </View>
          <MovementTag movement={movement} />
        </View>
        <RatingBadge value={entry.avg_overall} size="sm" style={styles.cardBadge} />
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

/** The place's cover photo; its monogram when nobody has posted one or it won't load. */
function Cover({
  path,
  name,
  letterSize,
  style,
}: {
  path: string | null;
  name: string;
  letterSize: number;
  style: StyleProp<ImageStyle>;
}) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  if (path && !failed) {
    return (
      <ReviewPhoto
        path={path}
        style={style}
        accessibilityLabel={`Photo of ${name}`}
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <View style={[style, styles.monogramCover, { backgroundColor: colors.surfaceRaised }]}>
      <AppText
        style={{
          fontFamily: fonts.bold,
          fontSize: letterSize,
          lineHeight: Math.round(letterSize * 1.2),
          color: colors.accentText,
        }}>
        {monogram(name)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: spacing.md },
  pressed: { opacity: 0.85 },
  shrink: { flexShrink: 1 },

  // The tile takes the height of the text beside it (the row stretches it), so their tops and
  // bottoms line up whatever the font size.
  header: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.md },
  tile: {
    width: 96,
    borderRadius: radius.md,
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
  headerText: { flex: 1, justifyContent: 'center', gap: spacing.sm },
  titles: { gap: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 32 },
  seeAll: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seeAllText: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 17, includeFontPadding: false },
  mapButton: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  spotlight: { borderRadius: radius.lg, overflow: 'hidden' },
  spotlightCover: { width: '100%', height: SPOTLIGHT_COVER_HEIGHT },
  spotlightBadge: { position: 'absolute', right: 14, top: SPOTLIGHT_COVER_HEIGHT - 20 },
  spotlightBody: { paddingHorizontal: spacing.lg, paddingTop: 14, gap: 10 },
  leaderLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingRight: 84 },
  leaderChip: { width: 26, height: 26, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  leaderLabel: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  leaderName: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  spotlightButtons: { flexDirection: 'row', gap: spacing.sm, padding: spacing.lg, paddingTop: spacing.md },
  spotButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  outlineButton: { borderWidth: 1 },
  spotButtonText: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19 },

  bleed: { marginHorizontal: -spacing.lg },
  row: { paddingHorizontal: spacing.lg, gap: spacing.md },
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
  monogramCover: { alignItems: 'center', justifyContent: 'center' },
});
