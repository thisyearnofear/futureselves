/**
 * inference-lane-panel.tsx — The observable proof of the hybrid split.
 *
 * Opens from the transmission pill. Shows, for this session:
 * - which lane each AI Logic request actually took (`on_device` vs `in_cloud`),
 *   what we asked for, the model, and the latency;
 * - the three environment facts that silently decide whether on-device can
 *   fire at all — provider mode, App Check credential, Prompt API presence,
 *   and whether an Origin-Trial meta tag is present.
 *
 * This is diagnostics, not analytics: nothing is persisted, nothing leaves
 * the device, and no prompt or response content is recorded. Keeping it
 * in-memory is what lets the panel exist at all in a build whose privacy
 * claim is "nothing leaves your machine".
 */

import { useCallback, useEffect, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, FONT_SIZE, LETTER_SPACING, RADIUS, SPACE } from "@/lib/design-tokens";
import {
  clearInferenceRecords,
  closeInferencePanel,
  readLaneEnvironment,
  useInferencePanelOpen,
  useInferenceRecords,
  type InferenceLane,
  type InferenceRecord,
  type LaneEnvironment,
} from "@/lib/inference-telemetry";
import { setTierOverride, useTierOverride } from "@/lib/tier-override";

const SURFACE_LABELS: Record<InferenceRecord["surface"], string> = {
  transmission: "Daily transmission",
  synthesis: "Weekly synthesis",
  acknowledgement: "The word, answered",
  confession: "Private confession (local only)",
  tts: "Voice",
  image: "Avatar",
};

/** "prefer_on_device" → "prefer on device". */
function humanize(value: string): string {
  return value.replace(/_/g, " ");
}

function laneColor(record: InferenceRecord): string {
  if (!record.ok) return COLORS.error;
  // A held-local confession is an intentional privacy boundary, not a gap.
  if (record.surface === "confession" && !record.lane) return COLORS.success;
  if (record.lane === "on_device") return COLORS.success;
  if (record.lane === "in_cloud") return "#A0B4D0";
  return COLORS.subtle;
}

function laneLabel(record: InferenceRecord): string {
  if (!record.ok) return "failed";
  if (record.surface === "confession" && !record.lane) return "held local";
  if (record.lane === "on_device") return "on device";
  if (record.lane === "in_cloud") return "cloud";
  return "unreported";
}

function clockTime(at: number): string {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
}

function EnvironmentRow({
  label,
  value,
  tone = "neutral",
  hint,
}: {
  label: string;
  value: string;
  tone?: "neutral" | "good" | "warn" | "bad";
  hint?: string;
}) {
  const color =
    tone === "good"
      ? COLORS.success
      : tone === "warn"
        ? COLORS.gold
        : tone === "bad"
          ? COLORS.error
          : COLORS.muted;
  return (
    <View style={styles.envRow}>
      <View style={styles.envCopy}>
        <Text style={styles.envLabel}>{label}</Text>
        {hint ? <Text style={styles.envHint}>{hint}</Text> : null}
      </View>
      <Text style={[styles.envValue, { color }]}>{value}</Text>
    </View>
  );
}

function RequestRow({ record }: { record: InferenceRecord }) {
  const color = laneColor(record);
  return (
    <View style={styles.requestRow}>
      <View style={styles.requestTop}>
        <Text style={styles.requestSurface}>
          {SURFACE_LABELS[record.surface]}
        </Text>
        <View style={[styles.lanePill, { borderColor: `${color}55` }]}>
          <Text style={[styles.lanePillText, { color }]}>{laneLabel(record)}</Text>
        </View>
      </View>
      <Text style={styles.requestMeta} numberOfLines={2}>
        {record.tier === "awakened" ? "Awakened" : "Free"} · asked{" "}
        {humanize(record.requested)}
        {record.model ? ` · ${record.model}` : ""} · {record.latencyMs}ms ·{" "}
        {clockTime(record.at)}
      </Text>
      {record.detail ? (
        <Text
          style={[
            styles.requestDetail,
            { color: record.ok ? COLORS.subtle : COLORS.error },
          ]}
          numberOfLines={2}
        >
          {record.detail}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * The tier is the lane — so the switch lives where the evidence is.
 * Web only: it sets the session-declared tier (`lib/tier-override.ts`)
 * that the real `useIsAwakened` gate reads, flipping the next request
 * between `PREFER_ON_DEVICE` and `PREFER_IN_CLOUD`.
 */
function TierSwitch() {
  const override = useTierOverride();
  const active = override ?? "free";
  return (
    <View style={styles.tierBlock}>
      <Text style={styles.tierLabel}>Inference tier</Text>
      <View style={styles.tierRow}>
        {(
          [
            { tier: "free" as const, label: "Free · PREFER_ON_DEVICE" },
            { tier: "awakened" as const, label: "Awakened · PREFER_IN_CLOUD" },
          ]
        ).map((option) => {
          const selected = active === option.tier;
          return (
            <Pressable
              key={option.tier}
              onPress={() => setTierOverride(option.tier)}
              style={[styles.tierOption, selected && styles.tierOptionActive]}
            >
              <Text
                style={[
                  styles.tierOptionText,
                  selected && styles.tierOptionTextActive,
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.tierHint}>
        Declared for this session — the next request takes the real gate&apos;s lane.
      </Text>
    </View>
  );
}

export function InferenceLanePanel() {
  const open = useInferencePanelOpen();
  const records = useInferenceRecords();
  const [env, setEnv] = useState<LaneEnvironment | null>(null);

  // Re-probe on every open: the whole point is to show the *current* state,
  // and the Prompt API can finish downloading between opens.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void readLaneEnvironment().then((next) => {
      if (!cancelled) setEnv(next);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleClose = useCallback(() => closeInferencePanel(), []);
  // A configured reCAPTCHA key is not a passed attestation: low-scoring
  // browsers (automation, datacenter egress, some incognito sessions) fail the
  // exchange and every AI call then returns "App Check token is invalid". Say
  // that here, because otherwise this panel reads green while every request
  // underneath it is red.
  const appCheckRejected = records.some(
    (record) =>
      !record.ok && record.detail?.includes("App Check token is invalid"),
  );

  return (
    <Modal
      animationType="slide"
      transparent
      visible={open}
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.eyebrow}>Inference lane</Text>
              <Text style={styles.title}>
                {records.length === 0
                  ? "No requests yet"
                  : `${records.length} request${records.length === 1 ? "" : "s"} this session`}
              </Text>
            </View>
            <Pressable onPress={handleClose} style={styles.closeButton} hitSlop={12}>
              <Ionicons name="close" size={18} color={COLORS.cream} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {Platform.OS === "web" ? <TierSwitch /> : null}
            <View style={styles.envBlock}>
              <EnvironmentRow
                label="Provider"
                value={env?.provider ?? "…"}
                tone={env?.provider === "firebase" ? "good" : "warn"}
                hint={
                  env && env.provider !== "firebase"
                    ? "Set EXPO_PUBLIC_AI_PROVIDER=firebase to run the hybrid lane"
                    : undefined
                }
              />
              <EnvironmentRow
                label="App Check"
                value={
                  env?.appCheck === "debug-token"
                    ? "debug token"
                    : env?.appCheck === "recaptcha"
                      ? appCheckRejected
                        ? "reCAPTCHA rejected"
                        : "reCAPTCHA Enterprise"
                      : "not configured"
                }
                tone={
                  env?.appCheck === "missing" || appCheckRejected
                    ? "bad"
                    : "good"
                }
                hint={
                  env?.appCheck === "missing"
                    ? "AI Logic rejects unsigned requests — every call will fail"
                    : appCheckRejected
                      ? "This browser's attestation was rejected. Automation and datacenter egress often score as bots; try ordinary desktop Chrome"
                      : undefined
                }
              />
              {env?.platform === "web" ? (
                <>
                  <EnvironmentRow
                    label="Chrome Prompt API"
                    value={env.promptAPI === "present" ? "present" : "absent"}
                    tone={env.promptAPI === "present" ? "good" : "warn"}
                    hint={
                      env.promptAPI === "absent"
                        ? "Cloud lane only. Chrome desktop 148+ exposes the Prompt API; other browsers serve cloud"
                        : undefined
                    }
                  />
                  <EnvironmentRow
                    label="Nano model"
                    value={env.availability ?? "…"}
                    tone={
                      env.availability === "available"
                        ? "good"
                        : env.availability === "downloadable" ||
                            env.availability === "downloading"
                          ? "warn"
                          : "neutral"
                    }
                    hint={
                      env.availability === "unavailable"
                        ? "Hardware, free disk, metered network, enterprise policy, or Chrome's On-device AI setting — no origin-trial token is required on current Chrome"
                        : undefined
                    }
                  />
                </>
              ) : null}
            </View>

            {records.length === 0 ? (
              <Text style={styles.empty}>
                Receive a transmission and it will appear here — with the lane
                that actually served it.
              </Text>
            ) : (
              <View style={styles.requestList}>
                {records.map((record) => (
                  <RequestRow key={record.id} record={record} />
                ))}
              </View>
            )}
          </ScrollView>

          {records.length > 0 ? (
            <Pressable onPress={clearInferenceRecords} style={styles.footerButton}>
              <Text style={styles.footerButtonText}>Clear session log</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(4,6,14,0.72)",
  },
  sheet: {
    maxHeight: "86%",
    borderTopLeftRadius: RADIUS.card,
    borderTopRightRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: "rgba(247,211,139,0.18)",
    backgroundColor: "#101320",
    paddingTop: SPACE.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingHorizontal: SPACE.md,
    paddingBottom: SPACE.sm,
  },
  eyebrow: {
    color: COLORS.gold,
    fontSize: FONT_SIZE.eyebrow,
    fontWeight: "700",
    letterSpacing: LETTER_SPACING.eyebrow,
    textTransform: "uppercase",
  },
  title: {
    color: COLORS.cream,
    fontSize: FONT_SIZE.heading,
    fontWeight: "700",
    marginTop: 2,
  },
  closeButton: {
    padding: 6,
    borderRadius: RADIUS.chip,
    backgroundColor: COLORS.mist,
  },
  body: {
    paddingHorizontal: SPACE.md,
    paddingBottom: SPACE.lg,
    gap: SPACE.md,
  },
  envBlock: {
    gap: 2,
    paddingVertical: SPACE.xs,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.mist,
  },
  tierBlock: {
    gap: 6,
    paddingBottom: SPACE.xs,
  },
  tierLabel: {
    color: COLORS.muted,
    fontSize: FONT_SIZE.caption,
    fontWeight: "600",
  },
  tierRow: {
    flexDirection: "row",
    gap: SPACE.xs,
  },
  tierOption: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: SPACE.xs,
    borderRadius: RADIUS.cardSmall,
    borderWidth: 1,
    borderColor: COLORS.mistLine,
    backgroundColor: COLORS.mistSoft,
  },
  tierOptionActive: {
    borderColor: COLORS.goldBorder,
    backgroundColor: COLORS.goldTint,
  },
  tierOptionText: {
    color: COLORS.subtle,
    fontSize: FONT_SIZE.eyebrow,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  tierOptionTextActive: {
    color: COLORS.gold,
  },
  tierHint: {
    color: COLORS.subtle,
    fontSize: FONT_SIZE.eyebrow,
    lineHeight: 14,
  },
  envRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: SPACE.sm,
    paddingVertical: 7,
  },
  envCopy: { flex: 1 },
  envLabel: {
    color: COLORS.muted,
    fontSize: FONT_SIZE.caption,
    fontWeight: "600",
  },
  envHint: {
    color: COLORS.subtle,
    fontSize: FONT_SIZE.eyebrow,
    marginTop: 2,
    lineHeight: 14,
  },
  envValue: {
    fontSize: FONT_SIZE.caption,
    fontWeight: "700",
  },
  empty: {
    color: COLORS.subtle,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
    paddingVertical: SPACE.sm,
  },
  requestList: { gap: SPACE.sm },
  requestRow: {
    paddingVertical: SPACE.sm,
    paddingHorizontal: SPACE.sm,
    borderRadius: RADIUS.cardSmall,
    backgroundColor: COLORS.cardBgSubtle,
    borderWidth: 1,
    borderColor: COLORS.mistSoft,
    gap: 4,
  },
  requestTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACE.sm,
  },
  requestSurface: {
    color: COLORS.cream,
    fontSize: FONT_SIZE.caption,
    fontWeight: "700",
    flex: 1,
  },
  lanePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
  },
  lanePillText: {
    fontSize: FONT_SIZE.eyebrow,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  requestMeta: {
    color: COLORS.subtle,
    fontSize: FONT_SIZE.eyebrow,
    lineHeight: 15,
  },
  requestDetail: {
    fontSize: FONT_SIZE.eyebrow,
    lineHeight: 15,
  },
  footerButton: {
    alignItems: "center",
    paddingVertical: SPACE.sm,
    marginBottom: SPACE.sm,
  },
  footerButtonText: {
    color: COLORS.subtle,
    fontSize: FONT_SIZE.caption,
    fontWeight: "700",
  },
});
