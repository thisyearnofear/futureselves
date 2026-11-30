import React, { useCallback, useMemo, useState } from "react";
import { FlatList, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInUp, FadeIn } from "react-native-reanimated";
import type { CastMember, TransmissionState } from "@/lib/futureself";
import { formatCastMember } from "@/lib/futureself";
import { AvatarReveal } from "@/components/avatar-reveal";
import { useRelatedSignals } from "@/hooks/use-related-signals";
import { styles } from "@/components/futureself-home.styles";
import { COLORS, TYPE } from "@/lib/design-tokens";

export type MemoryArchiveFilter = "all" | "pinned" | "recent";

interface MemoryArchiveSectionProps {
  transmissions: Array<TransmissionState>;
  pinnedSignalIds: Array<string>;
  onTogglePin: (signalId: string) => void;
  filter: MemoryArchiveFilter;
  onFilterChange: (filter: MemoryArchiveFilter) => void;
  showHeaderCta?: boolean;
  onOpenArchive?: () => void;
  expandedByDefault?: boolean;
}

const memoryFilters: Array<{
  key: MemoryArchiveFilter;
  label: string;
}> = [
  { key: "all", label: "All" },
  { key: "pinned", label: "Pinned" },
  { key: "recent", label: "Recent" },
];

export function MemoryArchiveSection({
  transmissions,
  pinnedSignalIds,
  onTogglePin,
  filter,
  onFilterChange,
  showHeaderCta = false,
  onOpenArchive,
  expandedByDefault = false,
}: MemoryArchiveSectionProps) {
  if (transmissions.length === 0) return null;

  const [expandedId, setExpandedId] = useState<string | null>(
    expandedByDefault ? transmissions[0]?.id ?? null : null,
  );
  // Stable toggle handler for the row component. Without useCallback the row's
  // React.memo is defeated by a new function on every render of the parent.
  const handleToggleExpand = useCallback((id: string) => {
    setExpandedId((current) => (current === id ? null : id));
  }, []);
  const pinnedSet = useMemo(() => new Set(pinnedSignalIds), [pinnedSignalIds]);
  const pinnedCount = transmissions.filter((transmission) => pinnedSet.has(transmission.id)).length;
  const recentOnly = transmissions.filter((transmission) => !pinnedSet.has(transmission.id));

  const filteredTransmissions = transmissions.filter((transmission) => {
    if (filter === "pinned") return pinnedSet.has(transmission.id);
    if (filter === "recent") return !pinnedSet.has(transmission.id);
    return true;
  });

  const headerCopy =
    filter === "pinned"
      ? "Kept close."
      : filter === "recent"
        ? "Still near the surface."
        : "Reopen a letter.";

  return (
    <Animated.View entering={FadeInUp.duration(260)} style={styles.memoryCard}>
      <View style={styles.memoryHeaderRow}>
        <View style={styles.memoryHeader}>
          <View style={styles.memoryBadge}>
            <Ionicons name="bookmark-outline" size={15} color="#F7D38B" />
          </View>
          <View style={styles.memoryCopy}>
            <Text style={[styles.sectionTitle, { textAlign: "left" }]}>Archive</Text>
            <Text style={[styles.sectionCopy, { textAlign: "left" }]}>{headerCopy}</Text>
          </View>
        </View>
        {showHeaderCta && onOpenArchive ? (
          <Pressable
            onPress={onOpenArchive}
            style={({ pressed }) => [styles.memoryArchiveButton, pressed && styles.pressed]}
          >
            <Text style={styles.memoryArchiveButtonText}>Open archive</Text>
            <Ionicons name="arrow-forward-outline" size={15} color="#F7D38B" />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.memoryFilterRow}>
        {memoryFilters.map((memoryFilter) => {
          const active = memoryFilter.key === filter;
          return (
            <Pressable
              key={memoryFilter.key}
              onPress={() => onFilterChange(memoryFilter.key)}
              style={({ pressed }) => [
                styles.memoryFilterChip,
                active && styles.memoryFilterChipActive,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.memoryFilterText,
                  active && styles.memoryFilterTextActive,
                ]}
              >
                {memoryFilter.key === "pinned"
                  ? `Pinned ${pinnedCount}`
                  : memoryFilter.key === "recent"
                    ? `Recent ${recentOnly.length}`
                    : memoryFilter.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {filteredTransmissions.length === 0 ? (
        <View style={styles.memoryEmptyState}>
          <Ionicons name="sparkles-outline" size={18} color="#8F96B4" />
          <Text style={styles.memoryEmptyTitle}>
            {filter === "pinned" ? "No pinned transmissions yet." : "No unpinned transmissions right now."}
          </Text>
          <Text style={styles.memoryEmptyBody}>
            {filter === "pinned"
              ? "Bookmark a transmission to keep it near the top of your archive."
              : "Pinned transmissions stay close. New arrivals will appear here as the line grows."}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredTransmissions}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <MemoryArchiveItem
              transmission={item}
              index={index}
              isPinned={pinnedSet.has(item.id)}
              isExpanded={expandedId === item.id}
              onTogglePin={onTogglePin}
              onToggleExpand={handleToggleExpand}
              allTransmissions={filteredTransmissions}
            />
          )}
          // scrollEnabled={false} because the parent ScrollView in app/archive.tsx
          // and the home page controls scrolling. FlatList here just virtualizes
          // row rendering so a 90-day archive doesn't mount every row up front.
          scrollEnabled={false}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          // Perf tuning: cap initial render, keep a small render window.
          // The home view shows ~5–10 rows; the archive page can hit 90+.
          initialNumToRender={6}
          windowSize={5}
          removeClippedSubviews
        />
      )}
    </Animated.View>
  );
}


function formatArchiveLatency(latencyMs?: number | null): string {
  if (!latencyMs || latencyMs <= 0) return "";
  return latencyMs < 1000
    ? ` · ${Math.round(latencyMs)}ms`
    : ` · ${(latencyMs / 1000).toFixed(1)}s`;
}

function shortArchiveModelName(model: string): string {
  if (/nano/i.test(model)) return "Gemini Nano";
  return model.replace(/^gemini-/i, "Gemini ").replace(/-/g, " ");
}

function ArchiveLaneReceipt({
  transmission,
}: {
  transmission: TransmissionState;
}) {
  const latency = formatArchiveLatency(transmission.inferenceLatencyMs);
  const model = transmission.inferenceModel;
  let line: string;
  let icon: "hardware-chip-outline" | "cloud-outline";
  let color: string;

  if (!model) {
    return null;
  }

  if (transmission.inferenceSource === "on_device") {
    line = `device · ${shortArchiveModelName(model)}${latency} · 0 bytes`;
    icon = "hardware-chip-outline";
    color = COLORS.success;
  } else if (transmission.inferenceSource === "in_cloud") {
    line = `cloud · ${shortArchiveModelName(model)}${latency}`;
    icon = "cloud-outline";
    color = COLORS.muted;
  } else {
    return null;
  }

  return (
    <View style={[archiveStyles.laneStamp, { borderColor: color }]}>
      <Ionicons name={icon} size={10} color={color} />
      <Text numberOfLines={1} style={[archiveStyles.laneStampText, { color }]}>
        {line}
      </Text>
    </View>
  );
}

interface MemoryArchiveItemProps {
  transmission: TransmissionState;
  index: number;
  isPinned: boolean;
  isExpanded: boolean;
  onTogglePin: (id: string) => void;
  onToggleExpand: (id: string) => void;
  allTransmissions: Array<TransmissionState>;
}

// Memoized so a single row doesn't re-render when a sibling row expands or when
// the user pins a different item. The row only re-renders when its own props
// (isPinned, isExpanded, transmission reference) actually change.
const MemoryArchiveItem = React.memo(function MemoryArchiveItem({
  transmission,
  index,
  isPinned,
  isExpanded,
  onTogglePin,
  onToggleExpand,
  allTransmissions,
}: MemoryArchiveItemProps) {
  return (
    <View
      style={[
        archiveStyles.letterShell,
        isPinned && archiveStyles.letterShellPinned,
        isExpanded && archiveStyles.letterShellExpanded,
      ]}
    >
      <Image
        source={require("@/assets/images/paper-swatch.webp")}
        style={archiveStyles.paperGrain}
        resizeMode="cover"
      />
      <View style={archiveStyles.foldLine} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${isExpanded ? "Close" : "Open"} letter from ${formatCastMember(transmission.castMember)}`}
        onPress={() => onToggleExpand(transmission.id)}
        style={({ pressed }) => [
          archiveStyles.letterPressArea,
          pressed && styles.pressed,
        ]}
      >
        <View style={archiveStyles.letterTopRow}>
          <View style={archiveStyles.objectMark}>
            <AvatarReveal
              castMember={transmission.castMember as CastMember}
              size={58}
              shape="object"
            />
            <View style={archiveStyles.waxSeal}>
              <Text style={archiveStyles.waxSealText}>F</Text>
            </View>
          </View>
          <View style={archiveStyles.letterCopy}>
            <Text style={archiveStyles.postmark}>
              № {String(index + 1).padStart(2, "0")} · {formatDateKey(transmission.dateKey)} ·{" "}
              {formatCastMember(transmission.castMember)}
            </Text>
            <Text numberOfLines={2} style={archiveStyles.letterTitle}>
              {transmission.title}
            </Text>
            <ArchiveLaneReceipt transmission={transmission} />
          </View>
        </View>

        <Text numberOfLines={isExpanded ? undefined : 2} style={archiveStyles.cliffhanger}>
          {transmission.cliffhanger}
        </Text>

        {isExpanded ? (
          <View style={archiveStyles.openedLetter}>
            <Text style={archiveStyles.openedLabel}>The letter, as filed</Text>
            <Text style={archiveStyles.openedExcerpt}>{transmission.text}</Text>
            <View style={archiveStyles.actionRow}>
              <Ionicons name="arrow-forward-outline" size={14} color={COLORS.gold} />
              <Text style={archiveStyles.actionText}>{transmission.actionPrompt}</Text>
            </View>
            <RelatedSignalsList
              sourceTransmission={transmission}
              allTransmissions={allTransmissions}
            />
          </View>
        ) : null}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isPinned ? "Unpin this letter" : "Pin this letter close"}
        onPress={() => onTogglePin(transmission.id)}
        style={({ pressed }) => [
          archiveStyles.pinButton,
          isPinned && archiveStyles.pinButtonPinned,
          pressed && styles.pressed,
        ]}
      >
        <Ionicons
          name={isPinned ? "bookmark" : "bookmark-outline"}
          size={15}
          color={isPinned ? COLORS.ink : COLORS.gold}
        />
      </Pressable>
    </View>
  );
});

export function sortMemoryTransmissions(
  transmissions: Array<TransmissionState>,
  pinnedSignalIds: Array<string>,
) {
  const pinnedSet = new Set(pinnedSignalIds);
  return [...transmissions].sort((left, right) => {
    const leftPinned = pinnedSet.has(left.id);
    const rightPinned = pinnedSet.has(right.id);
    if (leftPinned === rightPinned) return right.createdAt - left.createdAt;
    return leftPinned ? -1 : 1;
  });
}

function formatDateKey(dateKey: string) {
  const [year, month, day] = dateKey.split("-");
  if (!year || !month || !day) return dateKey;
  const date = new Date(`${year}-${month}-${day}T12:00:00`);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

// ─── Related Signals (QVAC embeddings) ───────────────────────────────────────

interface RelatedSignalsListProps {
  sourceTransmission: TransmissionState;
  allTransmissions: Array<TransmissionState>;
}

function RelatedSignalsList({ sourceTransmission, allTransmissions }: RelatedSignalsListProps) {
  const { related, isComputing } = useRelatedSignals(sourceTransmission, allTransmissions, 3);

  if (isComputing) {
    return (
      <View style={styles.relatedContainer}>
        <View style={styles.relatedHeader}>
          <Ionicons name="git-network-outline" size={12} color="#A0B4D0" />
          <Text style={styles.relatedHeaderText}>Finding similar signals...</Text>
        </View>
      </View>
    );
  }

  if (related.length === 0) return null;

  return (
    <Animated.View entering={FadeIn.duration(400)} style={styles.relatedContainer}>
      <View style={styles.relatedHeader}>
        <Ionicons name="git-network-outline" size={12} color="#A0B4D0" />
        <Text style={styles.relatedHeaderText}>
          {related.length} similar signal{related.length !== 1 ? "s" : ""} in the line
        </Text>
      </View>
      <View style={styles.relatedList}>
        {related.map(({ transmission, similarity }) => (
          <Pressable
            key={transmission.id}
            onPress={() => {
              // Scroll to the related transmission by simulating expand
              // (parent doesn't expose this; tap reveals awareness)
            }}
            style={({ pressed }) => [styles.relatedItem, pressed && styles.pressed]}
          >
            <View style={styles.relatedBar}>
              <View
                style={[
                  styles.relatedBarFill,
                  { width: `${Math.round(similarity * 100)}%` },
                ]}
              />
            </View>
            <View style={styles.relatedContent}>
              <Text style={styles.relatedVoice}>
                {formatCastMember(transmission.castMember)}
              </Text>
              <Text numberOfLines={1} style={styles.relatedTitle}>
                {transmission.title}
              </Text>
            </View>
            <View style={styles.relatedSimilarityBadge}>
              <Text style={styles.relatedSimilarityText}>
                {Math.round(similarity * 100)}%
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </Animated.View>
  );
}

const archiveStyles = StyleSheet.create({
  letterShell: {
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: COLORS.cardBgSubtle,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    shadowColor: "#000",
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 3,
  },
  letterShellPinned: {
    borderColor: COLORS.gold,
    transform: [{ translateY: -2 }],
    shadowOpacity: 0.36,
    shadowRadius: 20,
  },
  letterShellExpanded: {
    backgroundColor: COLORS.cardBg,
    borderColor: COLORS.gold,
  },
  paperGrain: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
    opacity: 0.14,
  },
  foldLine: {
    position: "absolute",
    top: 0,
    left: 16,
    right: 16,
    height: 1,
    backgroundColor: COLORS.goldBorder,
  },
  letterPressArea: {
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingRight: 54,
  },
  letterTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  objectMark: {
    width: 66,
    height: 66,
    alignItems: "center",
    justifyContent: "center",
  },
  waxSeal: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.gold,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  waxSealText: {
    color: COLORS.ink,
    fontFamily: TYPE.serif,
    fontSize: 13,
    lineHeight: 15,
  },
  letterCopy: {
    flex: 1,
    gap: 5,
  },
  postmark: {
    color: "#8F96B4",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.9,
    lineHeight: 14,
    textTransform: "uppercase",
  },
  letterTitle: {
    color: COLORS.cream,
    fontFamily: TYPE.serif,
    fontSize: 22,
    lineHeight: 26,
  },
  laneStamp: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    maxWidth: "100%",
    borderWidth: 1,
    borderRadius: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    transform: [{ rotate: "-0.6deg" }],
  },
  laneStampText: {
    flexShrink: 1,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.7,
    lineHeight: 12,
    textTransform: "uppercase",
  },
  cliffhanger: {
    maxWidth: 560,
    color: "#D9CFBC",
    fontFamily: TYPE.serifItalic,
    fontSize: 17,
    lineHeight: 23,
  },
  openedLetter: {
    gap: 10,
    marginTop: 4,
    paddingTop: 14,
    borderTopWidth: 1,
    borderColor: COLORS.goldTint,
  },
  openedLabel: {
    color: COLORS.gold,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
    lineHeight: 14,
    textTransform: "uppercase",
  },
  openedExcerpt: {
    maxWidth: 560,
    color: "#E8E1D3",
    fontFamily: TYPE.serif,
    fontSize: 18,
    lineHeight: 27,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  actionText: {
    flex: 1,
    color: COLORS.gold,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },
  pinButton: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.goldTint,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
  },
  pinButtonPinned: {
    backgroundColor: COLORS.gold,
    borderColor: COLORS.gold,
  },
});
