import { useCallback, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { Authenticated, AuthLoading, Unauthenticated, useAction } from "convex/react";
import { useQuery } from "convex/react";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/convex/_generated/api";
import { AuthScreen } from "@/components/auth-screen";
import { FutureselfHome } from "@/components/futureself-home";
import { OnboardingFlow } from "@/components/onboarding-flow";
import { ColdStartProgress } from "@/components/cold-start-progress";
import type { GameState } from "@/lib/futureself";
import { getLocalDateKey } from "@/lib/futureself";
import { isFirebaseMode, isLocalMode } from "@/lib/ai";
import { useReminderPreferences } from "@/lib/reminder-preferences";
import { useDailyReminder } from "@/lib/use-daily-reminder";
import { ScreenGrain } from "@/components/ui/night-grain";
import { AtmosphereBackground } from "@/components/ui/atmosphere-background";
import { NightDither } from "@/components/ui/night-dither";
import { useDemoGameState, useDemoTimelineActive } from "@/lib/demo-timeline";

export default function Index() {
    const demoActive = useDemoTimelineActive();
    return (
        <LinearGradient colors={["#080A17", "#11162B", "#21172D"]} style={styles.background}>
        {/* The night has light in it. This was described in docs/design.md §
            Materials for months and rendered by nothing, so every screen was a
            flat three-stop gradient — the reason the app read as sterile. */}
        <AtmosphereBackground />
        <NightDither />
        <ScreenGrain />
            <StatusBar style="light" />
            <SafeAreaView style={styles.safeArea}>
                {/* Judge mode (?demo=day30 or "Step into Day 30") renders the
                    seeded Day-30 timeline straight into the real screens —
                    no signup, no onboarding, live AI Logic inference. */}
                {demoActive ? (
                    <DemoGameShell />
                ) : (
                    <>
                        <AuthLoading>
                            <LoadingState label="Opening your timeline..." />
                        </AuthLoading>
                        <Unauthenticated>
                            <AuthScreen />
                        </Unauthenticated>
                        <Authenticated>
                            <GameShell />
                        </Authenticated>
                    </>
                )}
            </SafeAreaView>
        </LinearGradient>
    );
}

function DemoGameShell() {
    const [dateKey] = useState(() => getLocalDateKey());
    const demoState = useDemoGameState();
    const reminderPreferences = useReminderPreferences();
    return (
        <FutureselfHome
            demoMode
            state={demoState}
            dateKey={dateKey}
            reminderPreferences={reminderPreferences.preferences}
            saveReminderPreferences={reminderPreferences.savePreferences}
        />
    );
}

function GameShell() {
    const [dateKey] = useState(() => getLocalDateKey());
    const state = useQuery(api.game.getState, { dateKey });
    const generateTransmission = useAction(api.game.generateDailyTransmission);
    const reminderPreferences = useReminderPreferences();
    // The latest cliffhanger becomes the reminder's copy — the serialized
    // story is the strongest reason to come back, stronger than a generic nudge.
    const latestCliffhanger = state?.recentTransmissions?.[0]?.cliffhanger;
    useDailyReminder(reminderPreferences.preferences, reminderPreferences.isLoaded, {
      cliffhanger: latestCliffhanger,
    });

    const handleOnboardingComplete = useCallback(async () => {
        // Client-side AI modes (QVAC local, Firebase AI Logic hybrid) must not
        // reach the cloud action: `game.generateDailyTransmission` runs
        // Anthropic for the text and ElevenLabs for the audio — third-party
        // generative AI, which the #BuildHybridAI rules forbid in the
        // submission build. It would also be the very first transmission a
        // judge sees, so a leak here misrepresents the whole app.
        //
        // Nothing is lost by skipping it: FutureselfHome renders its
        // focus-mode "receive" chamber when there is no transmission today,
        // and that path generates client-side (on-device for free tier),
        // persists `inferenceSource`, and shows the arrival sequence.
        // Letting the first transmission happen from the chamber is also the
        // better demo: the user watches it generate on their own machine.
        if (isLocalMode() || isFirebaseMode()) return;
        try {
            await generateTransmission({
                dateKey,
                localNow: new Date().toLocaleString(),
            });
        } catch {
            // Transmission will be available on next visit
        }
    }, [dateKey, generateTransmission]);

    if (state === undefined) return <LoadingState label="Tuning the constellation..." />;

    const gameState = state as GameState;
    if (!gameState.persona) return <OnboardingFlow onCompleted={handleOnboardingComplete} />;
    return (
        <FutureselfHome
            state={gameState}
            dateKey={dateKey}
            reminderPreferences={reminderPreferences.preferences}
            saveReminderPreferences={reminderPreferences.savePreferences}
        />
    );
}

interface LoadingStateProps {
    label: string;
}

function LoadingState({ label }: LoadingStateProps) {
    return (
        <View style={styles.loadingContainer}>
            <ActivityIndicator color="#F7D38B" size="large" />
            <Text style={styles.loadingText}>{label}</Text>
            <ColdStartProgress />
        </View>
    );
}

const styles = StyleSheet.create({
    background: {
        flex: 1,
        overflow: "hidden",
    },
    safeArea: {
        flex: 1,
    },
    loadingContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
    },
    loadingText: {
        color: "#BFC6DE",
        fontSize: 15,
        fontWeight: "700",
    },
});
