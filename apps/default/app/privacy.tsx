import { ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Pressable } from "react-native";
import {
  COLORS,
  FONT_SIZE,
  HAIRLINE,
  LETTER_SPACING,
  SPACE,
} from "@/lib/design-tokens";

/**
 * privacy.tsx — the public privacy statement, served at `/privacy`.
 *
 * This route exists for a boring, non-negotiable reason: Google Play will not
 * publish an app without a public, reachable privacy policy URL. Until now the
 * statement lived only in `docs/privacy-posture.md`, which is a file in a repo —
 * not a URL a reviewer or an app-store listing can open.
 *
 * It is a *screen*, not a marketing page, and it deliberately reads like the rest
 * of the product: the same dark ground, the same cream and gold, the same
 * small-caps section marks. A privacy page that looks like a different website
 * reads as boilerplate; this one should look like something a person wrote.
 *
 * **Accuracy rule:** every claim here is checked against what the build in the
 * store actually does. The June 2026 version claimed all AI ran on-device and
 * that nothing left the phone. That was true of the QVAC submission build and is
 * not true of this one, so it is gone. If a claim stops being true, it gets
 * deleted — not softened.
 */
export default function PrivacyScreen() {
  const router = useRouter();

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <LinearGradient
        colors={["#080A17", "#11162B", "#21172D"]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
            hitSlop={12}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="chevron-back" size={20} color={COLORS.cream} />
          </Pressable>
          <Text style={styles.headerWord}>Privacy</Text>
          <View style={styles.backButton} />
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.eyebrow}>Future Selves</Text>
          <Text style={styles.title}>
            Your future self knows your deepest choices.
          </Text>
          <Text style={styles.lede}>
            We want you to know exactly where they go.
          </Text>

          <Text style={styles.paragraph}>
            Future Selves is a daily ritual. You give one word, a named voice
            sends a short transmission back, and you make one small choice. Your
            onboarding answers, check-ins, transmissions, reactions and choices
            are stored in our backend so your voices can remember what happened
            yesterday.
          </Text>

          <Section title="The short version">
            <Text style={styles.paragraph}>
              We do not sell your data. We do not train AI models on your data.
              We do not put advertising inside the ritual. This page lists every
              third party that can see a piece of it, and why.
            </Text>
          </Section>

          <Section title="What is stored, and who processes it">
            <Row
              what="Onboarding answers (name, chapter, arc, what you are avoiding, what is draining you)"
              where="Our backend (Convex)"
              who="Convex; the active AI provider when a transmission is generated"
            />
            <Row
              what="Daily check-in words and notes"
              where="Our backend"
              who="Convex; the active AI provider"
            />
            <Row
              what="The transmission written back to you"
              where="Our backend"
              who="Convex; the active AI provider"
            />
            <Row
              what="Transmission audio"
              where="Our backend storage"
              who="Convex; the speech provider, or your device's own voice"
            />
            <Row
              what="Your choices and reactions"
              where="Our backend"
              who="Convex; the active AI provider for the next transmission"
            />
            <Row
              what="Streak, divergence, unlock progress"
              where="Our backend"
              who="Convex — this is game state, not analytics"
            />
            <Row
              what="Email address, if you sign in"
              where="Our backend"
              who="Convex — authentication only"
            />
            <Row
              what="Purchase status, if you subscribe"
              where="RevenueCat"
              who="RevenueCat — to keep your entitlement in sync"
            />
          </Section>

          <Section title="The AI that writes to you">
            <Text style={styles.paragraph}>
              When a transmission is generated, the prompt — your onboarding
              answers, today&apos;s word, recent transmissions and recent choices
              — is sent from our backend to a cloud AI provider. The provider
              selected depends on availability: Anthropic (Claude), Featherless,
              or Venice AI. On the web version, generation runs through Google
              Firebase AI Logic instead.
            </Text>
            <Text style={styles.paragraph}>
              The provider receives the prompt content. It does not receive your
              identity, your email address, or your account.
            </Text>
          </Section>

          <Section title="What we never do">
            <Bullet>We do not sell your data. Not to advertisers, not to data brokers, not to anyone.</Bullet>
            <Bullet>We do not train AI models on your ritual. Your transmissions, check-ins and answers are never training data.</Bullet>
            <Bullet>We do not use your ritual content for advertising.</Bullet>
            <Bullet>We do not share your transmissions with other users. Sharing is a manual, opt-in action you take on a single moment.</Bullet>
            <Bullet>We do not collect biometric data. We do not run analytics or advertising SDKs inside the app.</Bullet>
          </Section>

          <Section title="Notifications">
            <Text style={styles.paragraph}>
              Daily reminders are opt-in, set by you in Settings, and can be
              switched off at any time. If you enable them, a push token is
              shared with Apple or Google so the reminder can be delivered.
            </Text>
          </Section>

          <Section title="Your choices">
            <Bullet>Share only what you choose. Nothing is posted automatically.</Bullet>
            <Bullet>Turn reminders off at any time in Settings.</Bullet>
            <Bullet>
              Ask for your data to be deleted by emailing us — we will delete your
              account and its ritual history, and confirm when it is done.
            </Bullet>
          </Section>

          <Section title="Third-party services">
            <Text style={styles.paragraph}>
              Convex (backend and storage), Anthropic, Featherless and Venice AI
              (transmission text), Google Firebase AI Logic (web generation),
              ElevenLabs (voice), RevenueCat (subscriptions), and Apple or Google
              (push delivery, if enabled). Each of these processes only the slice
              listed above.
            </Text>
          </Section>

          <Section title="Open source">
            <Text style={styles.paragraph}>
              This app is open source. You can read exactly what is sent where at
              github.com/thisyearnofear/futureselves. This page is not legal
              advice; it is a statement of intent we hold ourselves to, and it is
              updated when the product changes.
            </Text>
          </Section>

          <Section title="Contact">
            <Text style={styles.paragraph}>
              Questions, or a deletion request: papaandthejimjams@gmail.com. We
              answer in public where we can.
            </Text>
          </Section>

          <Text style={styles.footer}>
            Last updated November 2026.
          </Text>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.bulletRow}>
      <Text style={styles.bulletMark}>—</Text>
      <Text style={styles.bulletText}>{children}</Text>
    </View>
  );
}

function Row({
  what,
  where,
  who,
}: {
  what: string;
  where: string;
  who: string;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowWhat}>{what}</Text>
      <Text style={styles.rowMeta}>{where}</Text>
      <Text style={styles.rowMeta}>{who}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#080A17" },
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderBottomWidth: 1,
    borderBottomColor: HAIRLINE,
  },
  backButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  headerWord: {
    color: COLORS.cream,
    fontSize: FONT_SIZE.eyebrow,
    fontWeight: "700",
    letterSpacing: LETTER_SPACING.eyebrow,
    textTransform: "uppercase",
  },
  body: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.lg,
    paddingBottom: SPACE.xl,
    maxWidth: 680,
    width: "100%",
    alignSelf: "center",
  },
  eyebrow: {
    color: COLORS.gold,
    fontSize: FONT_SIZE.eyebrow,
    fontWeight: "700",
    letterSpacing: LETTER_SPACING.eyebrow,
    textTransform: "uppercase",
    marginBottom: SPACE.xs,
  },
  title: {
    color: COLORS.cream,
    fontSize: FONT_SIZE.title,
    lineHeight: 34,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  lede: {
    color: COLORS.muted,
    fontSize: FONT_SIZE.body,
    lineHeight: 24,
    marginTop: SPACE.xs,
    marginBottom: SPACE.md,
  },
  paragraph: {
    color: COLORS.muted,
    fontSize: FONT_SIZE.body,
    lineHeight: 24,
    marginBottom: SPACE.sm,
  },
  section: {
    marginTop: SPACE.lg,
    paddingTop: SPACE.md,
    borderTopWidth: 1,
    borderTopColor: HAIRLINE,
  },
  sectionTitle: {
    color: COLORS.gold,
    fontSize: FONT_SIZE.eyebrow,
    fontWeight: "700",
    letterSpacing: LETTER_SPACING.eyebrow,
    textTransform: "uppercase",
    marginBottom: SPACE.sm,
  },
  bulletRow: {
    flexDirection: "row",
    gap: SPACE.xs,
    marginBottom: SPACE.xs,
  },
  bulletMark: {
    color: COLORS.gold,
    fontSize: FONT_SIZE.body,
    lineHeight: 24,
    opacity: 0.6,
  },
  bulletText: {
    flex: 1,
    color: COLORS.muted,
    fontSize: FONT_SIZE.body,
    lineHeight: 24,
  },
  row: {
    paddingVertical: SPACE.sm,
    borderBottomWidth: 1,
    borderBottomColor: HAIRLINE,
  },
  rowWhat: {
    color: COLORS.cream,
    fontSize: FONT_SIZE.body,
    lineHeight: 21,
    marginBottom: 2,
  },
  rowMeta: {
    color: COLORS.subtle,
    fontSize: FONT_SIZE.caption,
    lineHeight: 18,
  },
  footer: {
    color: COLORS.subtle,
    fontSize: FONT_SIZE.caption,
    marginTop: SPACE.xl,
    textAlign: "center",
  },
});
