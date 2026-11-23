/**
 * use-weekly-synthesis.ts — asking for the week's reading.
 *
 * Lifted out of `futureself-home.tsx` when the weekly reflection moved off Today
 * (`docs/ux-direction.md` pass 10): the control that asks for the Sunday letter
 * belongs where the week's material lives, and both the home screen and the
 * archive need the same three-lane behaviour (local / firebase / cloud) without
 * two copies of it drifting apart.
 *
 * Lanes, and why:
 *  - **local mode** refuses outright. Synthesis ships seven days of letters and
 *    notes to a cloud LLM (`convex/synthesis.ts`), which would break the
 *    on-device thesis of the submission build. Saying so is better than a silent
 *    cloud call.
 *  - **firebase mode** synthesises client-side through AI Logic and persists via
 *    the public `saveSynthesis` mutation.
 *  - **cloud mode** calls the scheduled action.
 */

import { useCallback, useState } from "react";
import { Alert, Platform } from "react-native";
import * as Haptics from "expo-haptics";
import { useAction, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { generateFirebaseSynthesis } from "@/lib/firebase-ai";
import { isFirebaseMode, isLocalMode } from "@/lib/ai";
import type { TransmissionState } from "@/lib/futureself";

export function useWeeklySynthesis({
  transmissions,
  dateKey,
  isAwakened,
}: {
  transmissions: TransmissionState[];
  dateKey: string;
  isAwakened: boolean;
}) {
  const generateSynthesis = useAction(api.synthesis.generateWeeklySynthesis);
  const saveSynthesis = useMutation(api.synthesis.saveSynthesis);
  const [isGeneratingSynthesis, setIsGeneratingSynthesis] = useState(false);

  const generate = useCallback(async () => {
    if (isLocalMode()) {
      Alert.alert(
        "Synthesis runs in cloud mode",
        "Weekly synthesis isn't available on the local-only build yet — it would send your 7-day log to a cloud LLM.",
      );
      return;
    }

    try {
      setIsGeneratingSynthesis(true);

      const last7 = transmissions.slice(0, 7);
      const textLog = last7
        .map(
          (transmission) =>
            `Date: ${transmission.dateKey}\nVoice: ${transmission.castMember}\nMessage: ${transmission.text}\nUser's Reaction: ${transmission.response?.reaction || "none"}\nUser's Note: ${transmission.response?.replyNote || "none"}`,
        )
        .join("\n\n---\n\n");

      // The window is the seven letters themselves, oldest first — not a calendar
      // guess, so a missed day narrows the week instead of inventing one.
      const weekStartDateKey = last7[last7.length - 1]?.dateKey || dateKey;

      if (isFirebaseMode()) {
        const result = await generateFirebaseSynthesis(textLog, isAwakened);
        if (!result) throw new Error("AI failed to generate synthesis.");
        await saveSynthesis({
          weekStartDateKey,
          summary: result.summary,
          actionItems: result.actionItems,
        });
      } else {
        await generateSynthesis({ dateKey, weekStartDateKey, transmissionsText: textLog });
      }

      // The week read back is news, so it gets the arrival's haptic — and no
      // sound: `unlock` is the only cue this product spends on good news.
      if (Platform.OS !== "web") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (error) {
      Alert.alert("Failed to synthesize", error instanceof Error ? error.message : String(error));
    } finally {
      setIsGeneratingSynthesis(false);
    }
  }, [dateKey, generateSynthesis, isAwakened, saveSynthesis, transmissions]);

  return { generate, isGeneratingSynthesis };
}
