/**
 * you-sheet.tsx — one quiet place for "me" (`docs/ux-direction.md` pass 14).
 *
 * What was there before: a pill in the hero reading *"Ritual settings"*, which
 * opened a long form about timeline, archetype, voice and reminders. Two problems
 * with that. The word "settings" sentences the reader to administration, and the
 * four things they actually look for — my voice, my name, is the sound on, what
 * does this thing remember about me — were spread across that form, the archive
 * and a memory screen nobody had found.
 *
 * So this sheet states the four facts and offers the two doors that lead
 * anywhere else. It is a *sentence about you*, not a settings panel:
 *
 *   your line, read by Ember                       ← the voice, named
 *   Amani, Nairobi                                 ← the name it uses
 *   [sound]  off / on                              ← the one live switch
 *   what the line remembers            →           ← the ledger
 *   everything else (timeline, archetype…) →       ← the form, for those who want it
 *
 * Register rules apply as everywhere else: the facts about you are the voice's
 * serif, the controls are system type, headings are eyebrows on hairlines rather
 * than cards (`docs/design.md` § Register, § Composition).
 */

import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { TYPE } from "@/lib/design-tokens";
import type { PersonaState } from "@/lib/futureself";
import {
  inferVoicePresetFromSelectedVoice,
  voicePresetDescriptions,
  voicePresetLabels,
} from "@/lib/futureself";
import { useRitualSound } from "@/lib/sound";

export function YouSheet({
  visible,
  persona,
  onClose,
  onOpenSettings,
  onOpenMemory,
}: {
  visible: boolean;
  persona: PersonaState | null;
  onClose: () => void;
  onOpenSettings: () => void;
  onOpenMemory: () => void;
}) {
  const sound = useRitualSound();
  // The preset is not stored on the persona — it is inferred from the selected
  // provider voice, which is what actually speaks. Same inference the settings
  // form uses, so the two can never disagree.
  const preset = persona
    ? inferVoicePresetFromSelectedVoice(persona.selectedVoiceName)
    : null;

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <Pressable accessibilityLabel="Close" onPress={onClose} style={styles.backdrop}>
        {/* Swallow taps inside the sheet so only the backdrop dismisses. */}
        <Pressable onPress={() => {}} style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.rule} />
            <Text style={styles.eyebrow}>your line</Text>

            <Text style={styles.voiceLine}>
              {preset ? `Read by ${voicePresetLabels[preset]}` : "No voice chosen yet"}
            </Text>
            {preset ? (
              <Text style={styles.voiceNote}>{voicePresetDescriptions[preset]}</Text>
            ) : null}
            <Text style={styles.nameLine}>
              {persona ? `${persona.name}${persona.city ? `, ${persona.city}` : ""}` : ""}
            </Text>

            <View style={styles.row}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowLabel}>sound</Text>
                <Text style={styles.rowNote}>
                  {sound.enabled
                    ? "Three cues: the letter arriving, a move committed, a voice opening."
                    : "Off. The ritual is unchanged — every cue is decoration over a finished act."}
                </Text>
              </View>
              <Switch
                accessibilityLabel="Ritual sound cues"
                onValueChange={sound.setEnabled}
                thumbColor={sound.enabled ? "#F7D38B" : "#F8F0DE"}
                trackColor={{ false: "rgba(255,255,255,0.18)", true: "rgba(247,211,139,0.45)" }}
                value={sound.enabled}
              />
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onOpenMemory();
              }}
              style={({ pressed }) => [styles.row, styles.rowButton, pressed && styles.pressed]}
            >
              <View style={styles.rowCopy}>
                <Text style={styles.rowLabel}>what the line remembers</Text>
                <Text style={styles.rowNote}>Every note you left, and which voices have spoken.</Text>
              </View>
              <Ionicons name="arrow-forward-outline" size={16} color="#F7D38B" />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onOpenSettings();
              }}
              style={({ pressed }) => [styles.row, styles.rowButton, pressed && styles.pressed]}
            >
              <View style={styles.rowCopy}>
                <Text style={styles.rowLabel}>everything else</Text>
                <Text style={styles.rowNote}>Timeline, archetype, voice, reminders.</Text>
              </View>
              <Ionicons name="arrow-forward-outline" size={16} color="#F7D38B" />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
            >
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(6,8,18,0.72)",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  sheet: {
    width: "100%",
    maxWidth: 620,
    maxHeight: "86%",
    backgroundColor: "rgba(12,15,30,0.98)",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  content: {
    padding: 24,
    paddingBottom: 34,
    gap: 14,
  },
  rule: {
    width: 28,
    height: 1,
    backgroundColor: "rgba(247,211,139,0.35)",
  },
  eyebrow: {
    fontSize: 11,
    letterSpacing: 2.4,
    textTransform: "uppercase",
    fontWeight: "700",
    color: "#8C93AE",
  },
  /** The facts about you are the voice's register: serif, not a form label. */
  voiceLine: {
    fontFamily: TYPE.serif,
    fontSize: 26,
    lineHeight: 34,
    color: "#F8F0DE",
  },
  voiceNote: {
    fontFamily: TYPE.serifItalic,
    fontSize: 15,
    lineHeight: 22,
    color: "#A9B0C8",
  },
  nameLine: {
    fontFamily: TYPE.serifItalic,
    fontSize: 18,
    lineHeight: 26,
    color: "#D9CFBC",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.06)",
  },
  rowButton: {
    paddingBottom: 2,
  },
  rowCopy: {
    flex: 1,
    gap: 4,
  },
  rowLabel: {
    fontSize: 13,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: "#8C93AE",
    fontWeight: "700",
  },
  rowNote: {
    fontSize: 14,
    lineHeight: 20,
    color: "#C8D4E8",
    fontWeight: "600",
  },
  closeButton: {
    marginTop: 10,
    alignSelf: "center",
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  closeText: {
    color: "#F8F0DE",
    fontSize: 13,
    fontWeight: "800",
  },
  pressed: {
    opacity: 0.78,
  },
});
