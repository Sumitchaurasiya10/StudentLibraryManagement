import React, { ComponentRef, useMemo, useRef, useState } from 'react';
import {
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BookOpen, Calendar, Clock } from 'lucide-react-native';
import { BORDER_RADIUS, SPACING } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { fontScale } from '../utils/layout';

export interface MobileHeatmapRecord {
  date: string;
  total_seconds: number | string;
  first_check_in?: string | null;
  last_check_out?: string | null;
  is_active_session?: boolean;
  session_count?: number;
  seat_number?: string | null;
  attendance_status?: string | null;
}

export type HeatmapRange = '30d' | '90d' | '365d';

interface DayCell {
  date: Date;
  dateStr: string;
  inRange: boolean;
  level: 0 | 1 | 2 | 3 | 4;
  entry?: MobileHeatmapRecord;
}

interface AttendanceHeatmapCardProps {
  records: MobileHeatmapRecord[];
  onScanPress?: () => void;
}

const RANGE_OPTIONS: Array<{ key: HeatmapRange; label: string; days: number }> = [
  { key: '30d', label: '30D', days: 30 },
  { key: '90d', label: '90D', days: 90 },
  { key: '365d', label: '365D', days: 365 },
];

const LIGHT_LEVEL_COLORS: Record<0 | 1 | 2 | 3 | 4, { bg: string; border: string }> = {
  0: { bg: '#EAF3F1', border: '#E1ECE9' },
  1: { bg: '#BFEAE2', border: '#9BDED3' },
  2: { bg: '#74D3C6', border: '#4BC2B3' },
  3: { bg: '#1EB29F', border: '#179A89' },
  4: { bg: '#126F6D', border: '#0F5655' },
};

const DARK_LEVEL_COLORS: Record<0 | 1 | 2 | 3 | 4, { bg: string; border: string }> = {
  0: { bg: '#13292F', border: '#1E3A42' },
  1: { bg: '#194C52', border: '#24666E' },
  2: { bg: '#21878A', border: '#319EA1' },
  3: { bg: '#32B8AF', border: '#4DD4CB' },
  4: { bg: '#53D6D0', border: '#7EE8E3' },
};

const WEEKDAY_HINTS = ['M', '', 'W', '', 'F', '', 'S'];

const toLocalDayKey = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const parseRecordDayKey = (dateInput: unknown): string => {
  if (!dateInput) return '';
  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    // Only treat bare YYYY-MM-DD dates as literal day keys; ISO timestamps must resolve in device local time
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  }
  const d = new Date(dateInput as string | Date);
  if (Number.isNaN(d.getTime())) return '';
  return toLocalDayKey(d);
};

const getIntensityLevel = (seconds: number): 0 | 1 | 2 | 3 | 4 => {
  if (seconds <= 0) return 0;
  if (seconds < 2 * 3600) return 1;
  if (seconds < 5 * 3600) return 2;
  if (seconds < 8 * 3600) return 3;
  return 4;
};

const formatStudyDuration = (seconds: number): string => {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  if (h === 0 && m === 0 && safe > 0) return `${safe}s`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
};

const formatDisplayDate = (dateStr: string): string => {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const AttendanceHeatmapCard: React.FC<AttendanceHeatmapCardProps> = ({
  records,
  onScanPress,
}) => {
  const { isDark, themeColors, animatedColors } = useTheme();
  const [range, setRange] = useState<HeatmapRange>('90d');
  const [selectedCell, setSelectedCell] = useState<DayCell | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);

  const levelPalette = isDark ? DARK_LEVEL_COLORS : LIGHT_LEVEL_COLORS;

  const { weeks, totalStudyDays, monthMarkers } = useMemo(() => {
    const daysCount = RANGE_OPTIONS.find((r) => r.key === range)?.days ?? 90;

    const recordMap = new Map<string, MobileHeatmapRecord>();
    records.forEach((item) => {
      const key = parseRecordDayKey(item.date);
      if (key) {
        recordMap.set(key, item);
      }
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const startDate = new Date(today);
    startDate.setDate(today.getDate() - (daysCount - 1));

    // Align grid start to Monday so weekday rows align consistently
    const startWeekdayOffset = (startDate.getDay() + 6) % 7;
    const gridStart = new Date(startDate);
    gridStart.setDate(startDate.getDate() - startWeekdayOffset);

    const endWeekdayOffset = 6 - ((today.getDay() + 6) % 7);
    const gridEnd = new Date(today);
    gridEnd.setDate(today.getDate() + endWeekdayOffset);

    const builtWeeks: DayCell[][] = [];
    const markers: Array<{ weekIdx: number; label: string }> = [];
    let currentWeek: DayCell[] = [];
    let activeDaysInRange = 0;
    let lastMarkerMonth = -1;

    const cursor = new Date(gridStart);
    while (cursor <= gridEnd) {
      const dateStr = toLocalDayKey(cursor);
      const inRange = cursor >= startDate && cursor <= today;
      const entry = inRange ? recordMap.get(dateStr) : undefined;
      const seconds = Number(entry?.total_seconds || 0);
      const level = inRange && entry ? getIntensityLevel(seconds > 0 ? seconds : 1) : 0;

      if (inRange && entry) {
        activeDaysInRange += 1;
      }

      if (inRange && cursor.getMonth() !== lastMarkerMonth && currentWeek.length === 0) {
        markers.push({
          weekIdx: builtWeeks.length,
          label: cursor.toLocaleDateString(undefined, { month: 'short' }),
        });
        lastMarkerMonth = cursor.getMonth();
      } else if (
        inRange &&
        cursor.getDate() === 1 &&
        cursor.getMonth() !== lastMarkerMonth
      ) {
        markers.push({
          weekIdx: builtWeeks.length,
          label: cursor.toLocaleDateString(undefined, { month: 'short' }),
        });
        lastMarkerMonth = cursor.getMonth();
      }

      currentWeek.push({
        date: new Date(cursor),
        dateStr,
        inRange,
        level,
        entry,
      });

      if (currentWeek.length === 7) {
        builtWeeks.push(currentWeek);
        currentWeek = [];
      }

      cursor.setDate(cursor.getDate() + 1);
    }

    if (currentWeek.length > 0) {
      builtWeeks.push(currentWeek);
    }

    return {
      weeks: builtWeeks,
      totalStudyDays: activeDaysInRange,
      monthMarkers: markers,
    };
  }, [range, records]);

  const handleRangeChange = (nextRange: HeatmapRange) => {
    setRange(nextRange);
    setSelectedCell(null);
  };

  const cellSize = range === '30d' ? 20 : range === '90d' ? 14 : 12;
  const cellGap = range === '30d' ? 6 : 4;
  const columnWidth = cellSize + cellGap;

  return (
    <Animated.View
      style={[
        styles.card,
        {
          backgroundColor: animatedColors.surface,
          borderColor: animatedColors.border,
        },
      ]}
    >
      {/* Card Header + Range Filter */}
      <View style={styles.headerRow}>
        <View style={styles.titleBlock}>
          <View style={styles.titleRow}>
            <View style={[styles.iconPill, { backgroundColor: themeColors.accentSoft }]}>
              <Calendar size={fontScale(15)} color={themeColors.primary} />
            </View>
            <View>
              <Animated.Text style={[styles.title, { color: animatedColors.text }]}>
                Attendance Heatmap
              </Animated.Text>
              <Text style={[styles.subTitle, { color: themeColors.textSecondary }]}>
                {totalStudyDays} {totalStudyDays === 1 ? 'study day' : 'study days'} in past{' '}
                {range === '30d' ? '30' : range === '90d' ? '90' : '365'} days
              </Text>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.filterBar,
            { backgroundColor: themeColors.secondaryBg, borderColor: themeColors.borderSubtle },
          ]}
        >
          {RANGE_OPTIONS.map((opt) => {
            const active = range === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                onPress={() => handleRangeChange(opt.key)}
                activeOpacity={0.8}
                style={[
                  styles.filterChip,
                  active && { backgroundColor: themeColors.primaryDeep },
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    { color: active ? '#FFFFFF' : themeColors.textSecondary },
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {records.length === 0 ? (
        <View
          style={[
            styles.emptyBox,
            {
              backgroundColor: themeColors.secondaryBg,
              borderColor: themeColors.borderSubtle,
            },
          ]}
        >
          <View style={[styles.emptyIconBox, { backgroundColor: themeColors.accentSoft }]}>
            <BookOpen size={18} color={themeColors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.emptyTitle, { color: themeColors.text }]}>
              Your study journey starts here!
            </Text>
            <Text style={[styles.emptyBody, { color: themeColors.textSecondary }]}>
              No attendance history yet. Check in at the gate to log your first study session.
            </Text>
          </View>
          {onScanPress ? (
            <TouchableOpacity
              onPress={onScanPress}
              activeOpacity={0.85}
              style={[styles.emptyActionBtn, { backgroundColor: themeColors.accentSoft }]}
            >
              <Text style={[styles.emptyActionText, { color: themeColors.tabActiveTint }]}>
                Start Day 1
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <>
          {/* Compact Activity Grid */}
          <View style={styles.gridRow}>
            <View style={[styles.weekdayColumn, { gap: cellGap, marginTop: 18 }]}>
              {WEEKDAY_HINTS.map((day, idx) => (
                <View key={`wk-${idx}`} style={{ height: cellSize, justifyContent: 'center' }}>
                  <Text style={[styles.weekdayText, { color: themeColors.textMuted }]}>{day}</Text>
                </View>
              ))}
            </View>

            <ScrollView
              ref={scrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              onContentSizeChange={() => {
                if (range === '365d') {
                  scrollRef.current?.scrollToEnd({ animated: false });
                }
              }}
              contentContainerStyle={styles.gridScrollContent}
            >
              <View>
                {/* Month Marker Row */}
                <View style={[styles.monthRow, { height: 16 }]}>
                  {weeks.map((_, weekIdx) => {
                    const marker = monthMarkers.find((m) => m.weekIdx === weekIdx);
                    return (
                      <View key={`m-${weekIdx}`} style={{ width: columnWidth }}>
                        {marker ? (
                          <Text
                            numberOfLines={1}
                            style={[styles.monthText, { color: themeColors.textMuted }]}
                          >
                            {marker.label}
                          </Text>
                        ) : null}
                      </View>
                    );
                  })}
                </View>

                {/* Weeks Columns */}
                <View style={[styles.weeksRow, { gap: cellGap }]}>
                  {weeks.map((week, weekIdx) => (
                    <View key={`w-${weekIdx}`} style={{ gap: cellGap }}>
                      {week.map((cell) => {
                        if (!cell.inRange) {
                          return (
                            <View
                              key={cell.dateStr}
                              style={{ width: cellSize, height: cellSize }}
                            />
                          );
                        }

                        const swatch = levelPalette[cell.level];
                        const isSelected = selectedCell?.dateStr === cell.dateStr;

                        return (
                          <TouchableOpacity
                            key={cell.dateStr}
                            onPress={() => setSelectedCell(cell)}
                            activeOpacity={0.75}
                            hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
                            style={[
                              styles.cell,
                              {
                                width: cellSize,
                                height: cellSize,
                                backgroundColor: swatch.bg,
                                borderColor: isSelected ? themeColors.text : swatch.border,
                                borderWidth: isSelected ? 1.5 : 1,
                              },
                            ]}
                          />
                        );
                      })}
                    </View>
                  ))}
                </View>
              </View>
            </ScrollView>
          </View>

          {/* Tapped Day Details Strip */}
          {selectedCell ? (
            <View
              style={[
                styles.inspectorBar,
                {
                  backgroundColor: themeColors.secondaryBg,
                  borderColor: themeColors.borderSubtle,
                },
              ]}
            >
              <View style={styles.inspectorLeft}>
                <Clock size={13} color={themeColors.primary} />
                <Text style={[styles.inspectorDate, { color: themeColors.text }]}>
                  {formatDisplayDate(selectedCell.dateStr)}
                </Text>
              </View>
              <Text style={[styles.inspectorDuration, { color: themeColors.primary }]}>
                {selectedCell.entry
                  ? `${formatStudyDuration(Number(selectedCell.entry.total_seconds || 0))}${
                      selectedCell.entry.is_active_session ? ' (Active)' : ''
                    }`
                  : 'No study logged'}
              </Text>
            </View>
          ) : null}

          {/* Legend */}
          <View style={styles.legendRow}>
            <Text style={[styles.legendHint, { color: themeColors.textMuted }]}>
              Tap any day for study hours
            </Text>
            <View style={styles.legendSwatches}>
              <Text style={[styles.legendLabel, { color: themeColors.textMuted }]}>Less</Text>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <View
                  key={`lvl-${lvl}`}
                  style={[
                    styles.legendDot,
                    {
                      backgroundColor: levelPalette[lvl].bg,
                      borderColor: levelPalette[lvl].border,
                    },
                  ]}
                />
              ))}
              <Text style={[styles.legendLabel, { color: themeColors.textMuted }]}>More</Text>
            </View>
          </View>
        </>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
    shadowColor: '#124F52',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    flexWrap: 'wrap',
  },
  titleBlock: {
    flex: 1,
    minWidth: 150,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  iconPill: {
    width: 32,
    height: 32,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: fontScale(14),
    fontWeight: '800',
  },
  subTitle: {
    fontSize: fontScale(10),
    fontWeight: '600',
    marginTop: 1,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 1,
    padding: 3,
    gap: 2,
  },
  filterChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.round,
  },
  filterChipText: {
    fontSize: fontScale(10),
    fontWeight: '800',
  },
  emptyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1,
  },
  emptyIconBox: {
    width: 36,
    height: 36,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: fontScale(12),
    fontWeight: '800',
  },
  emptyBody: {
    fontSize: fontScale(10),
    fontWeight: '500',
    marginTop: 2,
    lineHeight: 14,
  },
  emptyActionBtn: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    borderRadius: BORDER_RADIUS.md,
  },
  emptyActionText: {
    fontSize: fontScale(10),
    fontWeight: '800',
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  weekdayColumn: {
    width: 14,
    alignItems: 'center',
  },
  weekdayText: {
    fontSize: fontScale(8),
    fontWeight: '700',
  },
  gridScrollContent: {
    paddingRight: 4,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  monthText: {
    fontSize: fontScale(9),
    fontWeight: '700',
  },
  weeksRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  cell: {
    borderRadius: 4,
  },
  inspectorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
  },
  inspectorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  inspectorDate: {
    fontSize: fontScale(11),
    fontWeight: '700',
  },
  inspectorDuration: {
    fontSize: fontScale(11),
    fontWeight: '800',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingTop: 2,
  },
  legendHint: {
    fontSize: fontScale(9),
    fontWeight: '500',
  },
  legendSwatches: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendLabel: {
    fontSize: fontScale(9),
    fontWeight: '600',
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 3,
    borderWidth: 1,
  },
});
