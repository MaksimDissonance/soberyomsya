import { useCallback, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { api, ApiError } from "../../src/api";
import { useAuth } from "../../src/auth";
import { Avatar } from "../../src/components/Avatar";
import { EmptyState, ErrorState } from "../../src/components/EmptyState";
import { Badge, Button, Card } from "../../src/components/ui";
import {
  availabilityMeta,
  categoryLabels,
  colors,
  formatDate,
  participantsLabel,
  tones,
} from "../../src/theme";
import type { ActivityDetails } from "../../src/types";

export default function ActivityScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { token, user } = useAuth();
  const [details, setDetails] = useState<ActivityDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  const load = useCallback(
    async (mode: "loading" | "refresh") => {
      if (!id) return;
      if (mode === "loading") setLoading(true);
      else setRefreshing(true);
      setError(null);
      try {
        const result = await api.getActivity(id, token);
        setDetails(result);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Не удалось загрузить встречу.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id, token],
  );

  useFocusEffect(
    useCallback(() => {
      void load("loading");
    }, [load]),
  );

  const runAction = async (action: "join" | "leave" | "cancel") => {
    if (!token || !id) {
      router.push("/login");
      return;
    }
    setPending(action);
    setActionError(null);
    try {
      const result = await api.activityAction(id, action, token);
      if (result.activity) setDetails(result.activity);
      else await load("refresh");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/login");
      } else {
        setActionError(err instanceof ApiError ? err.message : "Не удалось выполнить действие.");
      }
    } finally {
      setPending(null);
    }
  };

  const confirmAction = (action: "leave" | "cancel") => {
    if (action === "cancel") {
      Alert.alert("Отменить встречу?", "Участники получат уведомление, а страница останется только для чтения.", [
        { text: "Оставить", style: "cancel" },
        { text: "Отменить встречу", style: "destructive", onPress: () => void runAction("cancel") },
      ]);
      return;
    }
    Alert.alert("Покинуть встречу?", "Вы больше не будете числиться участником.", [
      { text: "Остаться", style: "cancel" },
      { text: "Выйти", style: "destructive", onPress: () => void runAction("leave") },
    ]);
  };

  const share = async () => {
    if (!details) return;
    try {
      await Share.share({
        message: `${details.title} — Соберёмся\n${api.baseUrl}/activities/${details.id}`,
      });
    } catch {
      // пользователь закрыл меню «Поделиться»
    }
  };

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  if (loading && !details) {
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <TopBar onBack={back} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  if (error && !details) {
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <TopBar onBack={back} />
        <ErrorState message={error} onRetry={() => void load("loading")} />
      </SafeAreaView>
    );
  }

  if (!details) {
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <TopBar onBack={back} />
        <EmptyState title="Встреча не найдена" description="Возможно, её уже удалили или она недоступна." />
      </SafeAreaView>
    );
  }

  const meta = availabilityMeta[details.availability] ?? availabilityMeta.confirmed;
  const tone = tones[meta.tone];
  const place = `${details.city}${details.district ? `, ${details.district}` : ""}, ${details.place}`;
  const recruitingLeft =
    details.availability === "recruiting" && details.minParticipants !== null
      ? Math.max(0, details.minParticipants - details.participantsCount)
      : 0;

  let primaryAction: ReactNode;
  if (!user) {
    primaryAction = (
      <Button title="Войти, чтобы присоединиться" onPress={() => router.push("/login")} />
    );
  } else if (details.viewer.isOrganizer) {
    primaryAction = (
      <View style={{ gap: 10 }}>
        <Badge label="Вы организатор" bg={colors.accentSoft} fg={colors.accentSoftInk} />
        {details.viewer.canCancel ? (
          <Button
            title="Отменить встречу"
            variant="outline"
            onPress={() => confirmAction("cancel")}
            loading={pending === "cancel"}
          />
        ) : null}
      </View>
    );
  } else if (details.viewer.isParticipant) {
    primaryAction = (
      <View style={{ gap: 10 }}>
        <Badge label="Вы идёте" bg={colors.successBg} fg={colors.successInk} />
        {details.viewer.canLeave ? (
          <Button
            title="Покинуть встречу"
            variant="outline"
            onPress={() => confirmAction("leave")}
            loading={pending === "leave"}
          />
        ) : (
          <Text style={styles.note}>
            Встреча уже началась — выход и передача роли недоступны. Обсуждение остаётся в чате.
          </Text>
        )}
      </View>
    );
  } else {
    const canJoin = details.viewer.canJoin;
    primaryAction = (
      <View style={{ gap: 8 }}>
        <Button
          title={
            pending === "join"
              ? "Присоединяемся…"
              : details.kind === "event"
                ? "Пойду"
                : "Присоединиться"
          }
          onPress={() => void runAction("join")}
          loading={pending === "join"}
          disabled={!canJoin}
        />
        {!canJoin && details.viewer.joinDisabledReason ? (
          <Text style={styles.note}>{details.viewer.joinDisabledReason}</Text>
        ) : null}
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <TopBar onBack={back} onShare={() => void share()} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void load("refresh")}
            tintColor={colors.accent}
          />
        }
      >
        <View style={styles.badgesRow}>
          <Badge
            label={categoryLabels[details.category] ?? details.category}
            bg={colors.accentSoft}
            fg={colors.accentSoftInk}
          />
          <Badge label={meta.label} bg={tone.bg} fg={tone.fg} />
        </View>

        <Text style={styles.title}>{details.title}</Text>

        {recruitingLeft > 0 ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>
              Набирается группа: до минимума не хватает {recruitingLeft}. Если не соберётся за 4 часа
              до начала, встреча отменится сама.
            </Text>
          </View>
        ) : null}

        <Card style={{ gap: 12 }}>
          <InfoRow
            icon="calendar-outline"
            title={formatDate(details.startsAt)}
            subtitle="Время по Москве"
          />
          <InfoRow icon="location-outline" title={place} subtitle="Общественное место" />
        </Card>

        <Card style={{ gap: 8 }}>
          <Text style={styles.sectionTitle}>О встрече</Text>
          <Text style={styles.description}>{details.description}</Text>
          {details.sourceUrl ? (
            <Pressable onPress={() => void Linking.openURL(details.sourceUrl!)} style={styles.linkRow}>
              <Ionicons name="open-outline" size={17} color={colors.accent} />
              <Text style={styles.linkText}>Страница события или билеты</Text>
            </Pressable>
          ) : null}
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={styles.sectionTitle}>Организатор</Text>
          <View style={styles.organizerRow}>
            <Avatar
              name={details.organizer.displayName}
              seed={details.organizer.id}
              image={details.organizer.avatarImage}
              size={44}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.organizerName}>{details.organizer.displayName}</Text>
              <Text style={styles.organizerMeta}>
                {details.organizerStats.verified ? "Проверенный организатор · " : ""}
                {details.organizerStats.hostedCount > 0
                  ? `встреч: ${details.organizerStats.hostedCount}`
                  : "первая встреча"}
              </Text>
            </View>
          </View>
          {details.participantsCount > 0 ? (
            <View style={{ gap: 8 }}>
              <Text style={styles.participantsCount}>
                {participantsLabel(details.participantsCount, details.maxParticipants)}
              </Text>
              <View style={styles.participants}>
                {details.participants.slice(0, 8).map((participant) => (
                  <View key={participant.id} style={styles.participant}>
                    <Avatar
                      name={participant.displayName}
                      seed={participant.id}
                      image={participant.avatarImage}
                      size={30}
                    />
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </Card>

        <Card style={{ gap: 10 }}>
          {primaryAction}
          {actionError ? <Text style={styles.error}>{actionError}</Text> : null}
          <Text style={styles.safety}>
            Встречайтесь только в общественных местах. Если вам от 14 до 17 лет, расскажите
            родителям, куда и с кем идёте.
          </Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function TopBar({ onBack, onShare }: { onBack: () => void; onShare?: () => void }) {
  return (
    <View style={styles.topBar}>
      <Pressable onPress={onBack} style={styles.topButton} accessibilityLabel="Назад">
        <Ionicons name="arrow-back" size={22} color={colors.ink} />
      </Pressable>
      <Text style={styles.topTitle}>Встреча</Text>
      {onShare ? (
        <Pressable onPress={onShare} style={styles.topButton} accessibilityLabel="Поделиться">
          <Ionicons name="share-outline" size={21} color={colors.ink} />
        </Pressable>
      ) : (
        <View style={styles.topButton} />
      )}
    </View>
  );
}

function InfoRow({
  icon,
  title,
  subtitle,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={20} color={colors.accent} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        <Text style={styles.infoTitle}>{title}</Text>
        <Text style={styles.infoSubtitle}>{subtitle}</Text>
      </View>
    </View>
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
  topBar: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
  },
  topButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  topTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.ink,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 36,
    gap: 12,
  },
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  title: {
    fontSize: 28,
    lineHeight: 33,
    fontWeight: "800",
    color: colors.ink,
    letterSpacing: -0.6,
  },
  notice: {
    backgroundColor: colors.warningBg,
    borderRadius: 14,
    padding: 12,
  },
  noticeText: {
    color: colors.warningInk,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 11,
  },
  infoTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.ink,
    lineHeight: 20,
  },
  infoSubtitle: {
    marginTop: 2,
    fontSize: 12,
    color: colors.muted,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.ink,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    color: "#344054",
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
    minHeight: 40,
  },
  linkText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.accent,
  },
  organizerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  organizerName: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.ink,
  },
  organizerMeta: {
    marginTop: 2,
    fontSize: 12,
    color: colors.muted,
  },
  participantsCount: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.muted,
  },
  participants: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  participant: {
    borderRadius: 999,
  },
  safety: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  note: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  error: {
    fontSize: 13,
    color: colors.danger,
  },
});
