import { useState } from "react";
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { api, ApiError } from "../src/api";
import { useAuth } from "../src/auth";
import { Button, Card, TextField } from "../src/components/ui";
import { colors } from "../src/theme";

export default function LoginScreen() {
  const router = useRouter();
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const submit = async () => {
    setError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail.includes("@")) {
      setError("Введите корректный email.");
      return;
    }
    if (password.length < 8) {
      setError("Пароль должен быть не короче 8 символов.");
      return;
    }
    if (mode === "register" && !ageConfirmed) {
      setError("Подтвердите, что вам уже исполнилось 14 лет.");
      return;
    }
    if (mode === "register" && !termsAccepted) {
      setError("Примите соглашение, политику и правила встреч.");
      return;
    }

    setPending(true);
    try {
      const user =
        mode === "login"
          ? await signIn(cleanEmail, password)
          : await signUp({ email: cleanEmail, password, ageConfirmed, termsAccepted });
      if (!user.displayName.trim()) {
        router.replace("/profile");
      } else if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/");
      }
    } catch (err) {
      if (err instanceof ApiError) {
        const firstField = err.fieldErrors ? Object.values(err.fieldErrors)[0] : null;
        setError(firstField ?? err.message);
      } else {
        setError("Не удалось выполнить вход. Попробуйте ещё раз.");
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.topRow}>
            <Pressable
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel="Закрыть"
              style={styles.closeButton}
            >
              <Ionicons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>

          <Text style={styles.title}>
            {mode === "login" ? "С возвращением" : "Давайте знакомиться"}
          </Text>
          <Text style={styles.subtitle}>
            {mode === "login"
              ? "Войдите, чтобы записываться на встречи и видеть свои планы."
              : "Создайте аккаунт — после входа останется выбрать имя и пару слов о себе."}
          </Text>

          <View style={styles.modeSwitch}>
            <Pressable
              onPress={() => {
                setMode("login");
                setError(null);
              }}
              style={[styles.modeButton, mode === "login" && styles.modeButtonActive]}
            >
              <Text style={[styles.modeText, mode === "login" && styles.modeTextActive]}>Вход</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setMode("register");
                setError(null);
              }}
              style={[styles.modeButton, mode === "register" && styles.modeButtonActive]}
            >
              <Text style={[styles.modeText, mode === "register" && styles.modeTextActive]}>
                Регистрация
              </Text>
            </Pressable>
          </View>

          <Card style={{ gap: 14 }}>
            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="anna@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
            />
            <TextField
              label="Пароль"
              value={password}
              onChangeText={setPassword}
              placeholder="Минимум 8 символов"
              secureTextEntry
              autoCapitalize="none"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              textContentType={mode === "login" ? "password" : "newPassword"}
            />

            {mode === "register" ? (
              <View style={{ gap: 10 }}>
                <CheckRow
                  checked={ageConfirmed}
                  onToggle={() => setAgeConfirmed((value) => !value)}
                  label="Мне уже исполнилось 14 лет"
                />
                <CheckRow
                  checked={termsAccepted}
                  onToggle={() => setTermsAccepted((value) => !value)}
                  label="Я принимаю соглашение, политику конфиденциальности и правила встреч"
                />
                <View style={styles.legalLinks}>
                  <Pressable onPress={() => void Linking.openURL(`${api.baseUrl}/legal/terms`)}>
                    <Text style={styles.link}>Соглашение</Text>
                  </Pressable>
                  <Pressable onPress={() => void Linking.openURL(`${api.baseUrl}/legal/privacy`)}>
                    <Text style={styles.link}>Конфиденциальность</Text>
                  </Pressable>
                  <Pressable onPress={() => void Linking.openURL(`${api.baseUrl}/legal/rules`)}>
                    <Text style={styles.link}>Правила встреч</Text>
                  </Pressable>
                </View>
                <Text style={styles.hint}>
                  Для 14–17 лет: расскажите родителям, куда и с кем идёте, и выбирайте только людные
                  общественные места.
                </Text>
              </View>
            ) : null}

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Button
              title={
                pending
                  ? "Подождите…"
                  : mode === "login"
                    ? "Войти"
                    : "Создать аккаунт"
              }
              onPress={() => void submit()}
              loading={pending}
            />
          </Card>

          <View style={styles.serverInfo}>
            <Text style={styles.serverText}>Сервер: {api.baseUrl}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function CheckRow({
  checked,
  onToggle,
  label,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={styles.checkRow}
    >
      <Ionicons
        name={checked ? "checkbox" : "square-outline"}
        size={22}
        color={checked ? colors.accent : colors.muted}
      />
      <Text style={styles.checkLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginBottom: 4,
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.ink,
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  modeSwitch: {
    marginTop: 16,
    marginBottom: 14,
    flexDirection: "row",
    backgroundColor: colors.surface2,
    borderRadius: 999,
    padding: 4,
  },
  modeButton: {
    flex: 1,
    minHeight: 40,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  modeButtonActive: {
    backgroundColor: colors.surface,
    shadowColor: "#101114",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  modeText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.muted,
  },
  modeTextActive: {
    color: colors.ink,
    fontWeight: "700",
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
  },
  checkLabel: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: colors.ink,
  },
  legalLinks: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    paddingLeft: 31,
  },
  link: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.accent,
    textDecorationLine: "underline",
  },
  hint: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
    paddingLeft: 31,
  },
  errorBox: {
    padding: 11,
    borderRadius: 12,
    backgroundColor: colors.dangerBg,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.danger,
  },
  serverInfo: {
    marginTop: 16,
    alignItems: "center",
  },
  serverText: {
    fontSize: 11,
    color: colors.muted,
  },
});
