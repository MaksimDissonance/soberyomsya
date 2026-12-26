import { useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { api, ApiError } from "../../src/api";
import { useAuth } from "../../src/auth";
import { Avatar } from "../../src/components/Avatar";
import { Button, Card, TextField } from "../../src/components/ui";
import { colors } from "../../src/theme";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, token, loading, signOut, setUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  if (loading) {
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>Профиль</Text>
          <Card style={{ gap: 12 }}>
            <Text style={styles.heroTitle}>Найдите компанию под своё настроение</Text>
            <Text style={styles.body}>
              Войдите, чтобы записываться на встречи и события, видеть свои планы и общаться в чате
              участников. Регистрация бесплатная, с 14 лет.
            </Text>
            <Button title="Войти или зарегистрироваться" onPress={() => router.push("/login")} />
          </Card>
          <View style={styles.tips}>
            <Text style={styles.tip}>• Только общественные места</Text>
            <Text style={styles.tip}>• Напоминания за 24 часа и за 2 часа до встречи</Text>
            <Text style={styles.tip}>• Можно выйти до начала, если планы изменились</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const needsOnboarding = !user.displayName.trim();

  const startEditing = () => {
    setName(user.displayName);
    setBio(user.bio);
    setError(null);
    setEditing(true);
  };

  const saveProfile = async () => {
    if (!token) return;
    if (name.trim().length < 2) {
      setError("Имя — от 2 до 40 символов.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await api.updateMe(token, { displayName: name, bio });
      setUser(result.user);
      setEditing(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось сохранить профиль.");
    } finally {
      setSaving(false);
    }
  };

  const pickAvatar = async () => {
    if (!token || avatarBusy) return;
    setAvatarError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setAvatarError("Разрешите доступ к фото в настройках телефона.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;

      setAvatarBusy(true);
      const mimeType = asset.mimeType ?? "image/jpeg";
      const extension = mimeType.includes("png") ? "png" : mimeType.includes("webp") ? "webp" : "jpg";
      const formData = new FormData();
      formData.append("avatar", {
        uri: asset.uri,
        name: asset.fileName ?? `avatar.${extension}`,
        type: mimeType,
      } as unknown as Blob);
      const resultData = await api.uploadAvatar(token, formData);
      setUser({ ...user, avatarImage: resultData.avatarImage });
    } catch (err) {
      setAvatarError(err instanceof ApiError ? err.message : "Не удалось загрузить фото.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const removeAvatarPhoto = async () => {
    if (!token || avatarBusy) return;
    setAvatarBusy(true);
    setAvatarError(null);
    try {
      await api.removeAvatar(token);
      setUser({ ...user, avatarImage: null });
    } catch (err) {
      setAvatarError(err instanceof ApiError ? err.message : "Не удалось удалить фото.");
    } finally {
      setAvatarBusy(false);
    }
  };

  if (needsOnboarding || editing) {
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>{needsOnboarding ? "Как вас показать другим?" : "Профиль"}</Text>
          <Card style={{ gap: 14 }}>
            <Text style={styles.body}>
              {needsOnboarding
                ? "Выберите имя и пару слов о себе — так участникам проще решиться на встречу."
                : "Обновите имя и рассказ о себе."}
            </Text>
            <TextField
              label="Отображаемое имя"
              value={name}
              onChangeText={setName}
              placeholder="Например, Аня"
              maxLength={40}
              autoCapitalize="words"
            />
            <TextField
              label="О себе"
              value={bio}
              onChangeText={setBio}
              placeholder="Чем увлекаетесь и какие встречи ищете"
              maxLength={280}
              multiline
              numberOfLines={4}
              style={{ minHeight: 110, textAlignVertical: "top" }}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button
              title={saving ? "Сохраняем…" : needsOnboarding ? "Сохранить и продолжить" : "Сохранить"}
              onPress={() => void saveProfile()}
              loading={saving}
            />
            {!needsOnboarding ? (
              <Button title="Отмена" variant="ghost" onPress={() => setEditing(false)} />
            ) : null}
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Профиль</Text>
        <Card style={{ gap: 12 }}>
          <View style={styles.profileRow}>
            <Avatar name={user.displayName} seed={user.id} image={user.avatarImage} size={64} />
            <View style={{ flex: 1, gap: 3 }}>
              <View style={styles.nameRow}>
                <Text style={styles.name}>{user.displayName}</Text>
                {user.role === "admin" ? <Text style={styles.adminBadge}>Администратор</Text> : null}
              </View>
              <Text style={styles.email}>{user.email}</Text>
            </View>
          </View>
          <Text style={styles.body}>
            {user.bio || "Пока без рассказа о себе. Добавьте пару слов — людям проще решиться на встречу с вами."}
          </Text>
          <Button
            title={
              avatarBusy
                ? "Подождите…"
                : user.avatarImage
                  ? "Заменить фото профиля"
                  : "Загрузить фото профиля"
            }
            variant="outline"
            onPress={() => void pickAvatar()}
            loading={avatarBusy}
          />
          {user.avatarImage ? (
            <Button
              title="Удалить фото"
              variant="ghost"
              onPress={() => void removeAvatarPhoto()}
              disabled={avatarBusy}
            />
          ) : null}
          {avatarError ? <Text style={styles.error}>{avatarError}</Text> : null}
          <Text style={styles.body}>
            Фото обрежется в квадрат 512×512. JPG, PNG или WebP до 5 МБ.
          </Text>
          <View style={styles.actionsRow}>
            <Button title="Редактировать" variant="outline" onPress={startEditing} style={{ flex: 1 }} />
            <Button
              title="Мои встречи"
              variant="outline"
              onPress={() => router.navigate("/my")}
              style={{ flex: 1 }}
            />
          </View>
        </Card>

        <Button
          title="Выйти из аккаунта"
          variant="ghost"
          onPress={() => void signOut()}
          style={{ marginTop: 16 }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: colors.ink,
    marginBottom: 14,
    letterSpacing: -0.5,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.ink,
    lineHeight: 25,
  },
  body: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.muted,
  },
  tips: {
    marginTop: 18,
    gap: 8,
    paddingHorizontal: 4,
  },
  tip: {
    fontSize: 13,
    color: colors.muted,
    lineHeight: 19,
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  name: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.ink,
  },
  adminBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.accentSoftInk,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: "hidden",
  },
  email: {
    fontSize: 13,
    color: colors.muted,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  error: {
    fontSize: 13,
    color: colors.danger,
  },
});
