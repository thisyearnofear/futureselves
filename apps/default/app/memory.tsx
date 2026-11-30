import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { useConvexAuth, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/convex/_generated/api";
import { formatCastMember, getLocalDateKey } from "@/lib/futureself";
import { AvatarReveal } from "@/components/avatar-reveal";
import type { CastMember } from "@/lib/futureself";
import { BottomNav } from "@/components/bottom-nav";
import { COLORS, HAIRLINE, TYPE } from "@/lib/design-tokens";
import { ScreenGrain } from "@/components/ui/night-grain";
import { AuthScreen } from "@/components/auth-screen";
import { useDemoMemoryLedger, useDemoTimelineActive } from "@/lib/demo-timeline";

/**
 * memory.tsx — "what the line remembers".
 *
 * The product has been carrying four kinds of memory (your notes back, your
 * reactions, the threads it opened, and which voices have spoken) and showing
 * exactly one of them at a time, inside a single letter. `docs/design-research.md`
 * §5 item 6: continuity that is only visible once per day reads as amnesia.
 *
 * The surface is set in the corpus's own vocabulary rather than as a dashboard:
 *
 * - **Your notes are the headline.** They are quoted in the italic serif — the
 *   same type the letter reserves for things a voice says — because they are the
 *   only words on this screen the player wrote themselves.
 * - **Status is small caps, never a badge.** `open` / `quiet` / `resolved` sit
 *   on the hairline like the `P.S.` mark does, so a thread reads as a state of
 *   the line rather than a ticket in a queue.
 * - **Totals are small print.** Counts belong at the bottom as a single quiet
 *   line. A memory surface that keeps score turns reflection into arithmetic.
 */
export default function MemoryScreen() {
  const router = useRouter();
  const [dateKey] = useState(() => getLocalDateKey());
  const demoActive = useDemoTimelineActive();
  const demoLedger = useDemoMemoryLedger();
  const { isAuthenticated, isLoading: isAuthLoading } = useConvexAuth();
  const shouldQuery = !demoActive && !isAuthLoading && isAuthenticated;
  const queriedLedger = useQuery(
    api.memory.getMemoryLedger,
    shouldQuery ? {} : "skip",
  );
  const ledger = demoActive ? demoLedger : queriedLedger;
  // Kept for parity with the home screen's date-keyed queries; this screen
  // reads history rather than today, so it does not depend on the value.
  void dateKey;

  if (!demoActive && !isAuthLoading && !isAuthenticated) {
    return (
      <LinearGradient colors={["#080A17", "#11162B", "#21172D"]} style={{ flex: 1 }}>
        <ScreenGrain />
        <StatusBar style="light" />
        <SafeAreaView style={{ flex: 1 }}>
          <AuthScreen />
        </SafeAreaView>
      </LinearGradient>
    );
  }

  if (ledger === undefined || (!demoActive && isAuthLoading)) {
    return (
      <LinearGradient colors={["#080A17", "#11162B", "#21172D"]} style={{ flex: 1 }}>
        <ScreenGrain />
        <StatusBar style="light" />
        <View style={styles.loadingState}>
          <Text style={styles.loadingText}>Remembering…</Text>
        </View>
      </LinearGradient>
    );
  }

  const notes = ledger.notes;
  const threads = ledger.threads;
  const voices = ledger.voices;
  const openThreads = threads.filter((thread) => thread.status === "open");
  const setDownThreads = threads.filter((thread) => thread.status === "quiet");
  const resolvedThreads = threads.filter((thread) => thread.status === "resolved");
  const hasAnything = notes.length > 0 || threads.length > 0 || voices.length > 0;

  return (
    <LinearGradient colors={["#080A17", "#11162B", "#21172D"]} style={{ flex: 1 }}>
        <ScreenGrain />
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          contentInsetAdjustmentBehavior="automatic"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.eyebrow}>What the line remembers</Text>
          <Text style={styles.title}>It hasn&apos;t forgotten.</Text>
          <Text style={styles.lede}>Notes, threads, and voices — carried forward.</Text>

          {!hasAnything ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>
                Nothing yet. The line starts remembering the moment you answer
                your first letter.
              </Text>
            </View>
          ) : null}

          {notes.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionLabelRow}>
                <Text style={styles.sectionLabel}>your words, kept</Text>
                <View style={styles.sectionRule} />
                <Text style={styles.sectionCount}>{notes.length}</Text>
              </View>
              {notes.map((note) => (
                <Pressable
                  key={note.responseId}
                  onPress={() => router.push("/archive" as never)}
                  style={({ pressed }) => [styles.note, pressed && styles.pressed]}
                >
                  <View style={styles.noteRule} />
                  <Text style={styles.noteQuote}>{`\u201C${note.note}\u201D`}</Text>
                  <Text style={styles.noteMeta}>
                    {`${formatDate(note.dateKey)} · to ${formatCastMember(note.castMember)} · ${note.title}`}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {threads.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionLabelRow}>
                <Text style={styles.sectionLabel}>threads</Text>
                <View style={styles.sectionRule} />
                <Text style={styles.sectionCount}>
                  {`${openThreads.length} open`}
                </Text>
              </View>
              {[...openThreads, ...setDownThreads, ...resolvedThreads].map((thread) => (
                <View key={thread.threadId} style={styles.thread}>
                  <View style={styles.threadHead}>
                    <Text style={styles.threadTitle}>{thread.title}</Text>
                    <Text style={styles.threadStatus}>
                      {thread.status === "open"
                        ? "still open"
                        : thread.status === "quiet"
                          ? "set down"
                          : "resolved"}
                    </Text>
                  </View>
                  <Text style={styles.threadSeed}>{thread.seed}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {voices.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionLabelRow}>
                <Text style={styles.sectionLabel}>voices that have spoken</Text>
                <View style={styles.sectionRule} />
                <Text style={styles.sectionCount}>{voices.length}</Text>
              </View>
              {voices.map((voice) => (
                <View key={voice.castMember} style={styles.voiceRow}>
                  <AvatarReveal castMember={voice.castMember as CastMember} size={48} shape="object" />
                  <View style={styles.voiceCopy}>
                    <Text style={styles.voiceName}>
                      {formatCastMember(voice.castMember)}
                    </Text>
                    <Text style={styles.voiceMeta}>
                      {`${voice.count === 1 ? "once" : `${voice.count}×`} · last ${formatDate(voice.lastDateKey)}`}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          <View style={styles.footerRule} />
          <Text style={styles.totals}>
            {`${ledger.totals.letters} letters · ${ledger.totals.notes} notes back · ${ledger.totals.openThreads} still open`}
          </Text>

          <Pressable
            onPress={() => router.push("/archive" as never)}
            style={({ pressed }) => [styles.backLink, pressed && styles.pressed]}
          >
            <Ionicons name="arrow-back-outline" size={13} color="#8C93AE" />
            <Text style={styles.backLinkText}>Back to the archive</Text>
          </Pressable>
        </ScrollView>
        <BottomNav />
      </SafeAreaView>
    </LinearGradient>
  );
}

/** `nov 22` — the same shape the letter's byline uses for a dated arrival. */
function formatDate(dateKey: string): string {
  const parsed = new Date(`${dateKey}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateKey;
  return parsed
    .toLocaleDateString("en-US", { month: "short", day: "numeric" })
    .toLowerCase();
}

const styles = StyleSheet.create({
  content: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 120,
    gap: 10,
  },
  loadingState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    color: "#8C93AE",
    fontSize: 14,
    letterSpacing: 0.4,
  },
  eyebrow: {
    color: "#8C93AE",
    fontSize: 10.5,
    letterSpacing: 1.8,
    textTransform: "uppercase",
  },
  title: {
    fontFamily: TYPE.serif,
    fontSize: 34,
    lineHeight: 40,
    color: "#F8F0DE",
    letterSpacing: 0.2,
    maxWidth: 560,
  },
  lede: {
    color: "#B9BDD0",
    fontSize: 15,
    lineHeight: 24,
    maxWidth: 520,
    marginBottom: 18,
  },
  empty: {
    paddingVertical: 26,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: COLORS.mistSoft,
    marginBottom: 10,
  },
  emptyText: {
    color: "#8C93AE",
    fontSize: 14,
    lineHeight: 22,
  },
  section: {
    marginBottom: 30,
  },
  sectionLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },
  sectionLabel: {
    color: "#8C93AE",
    fontSize: 10.5,
    letterSpacing: 1.8,
    textTransform: "uppercase",
  },
  sectionRule: {
    flex: 1,
    height: 1,
    backgroundColor: HAIRLINE,
  },
  sectionCount: {
    color: "rgba(140,147,174,0.7)",
    fontSize: 10.5,
    letterSpacing: 1.2,
  },
  note: {
    marginBottom: 22,
  },
  noteRule: {
    width: 28,
    height: 1,
    backgroundColor: COLORS.goldBorder,
    marginBottom: 10,
  },
  noteQuote: {
    fontFamily: TYPE.serifItalic,
    fontSize: 19,
    lineHeight: 28,
    color: "#D9CFBC",
    maxWidth: 520,
  },
  noteMeta: {
    marginTop: 7,
    color: "rgba(140,147,174,0.85)",
    fontSize: 11.5,
    letterSpacing: 0.3,
  },
  thread: {
    marginBottom: 18,
    paddingLeft: 14,
    borderLeftWidth: 1,
    borderLeftColor: "rgba(247,211,139,0.2)",
  },
  threadHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 12,
  },
  threadTitle: {
    color: "#E8E1D3",
    fontSize: 15,
    lineHeight: 22,
    flexShrink: 1,
  },
  threadStatus: {
    color: "rgba(140,147,174,0.85)",
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  threadSeed: {
    marginTop: 5,
    color: "#9BA1B8",
    fontSize: 13,
    lineHeight: 20,
    maxWidth: 520,
  },
  voiceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: HAIRLINE,
  },
  voiceCopy: {
    flex: 1,
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  voiceName: {
    color: "#E8E1D3",
    fontSize: 14.5,
  },
  voiceMeta: {
    color: "rgba(140,147,174,0.85)",
    fontSize: 11.5,
  },
  footerRule: {
    height: 1,
    backgroundColor: HAIRLINE,
    marginTop: 6,
    marginBottom: 12,
  },
  totals: {
    color: "rgba(140,147,174,0.8)",
    fontSize: 11.5,
    letterSpacing: 0.3,
  },
  backLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 22,
    alignSelf: "flex-start",
  },
  backLinkText: {
    color: "#8C93AE",
    fontSize: 12,
  },
  pressed: {
    opacity: 0.7,
  },
});
