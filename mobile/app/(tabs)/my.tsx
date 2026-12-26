import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { api, ApiError } from "../../src/api";
import { useAuth } from "../../src/auth";
import { ActivityCard } from "../../src/components/ActivityCard";
import { EmptyState, ErrorState } from "../../src/components/EmptyState";
import { Button } from "../../src/components/ui";
import { colors } from "../../src/theme";
import type { MyActivitiesResponse } from "../../src/types";

export default function MyScreen() {
  const router = useRouter();
  const { token, user, loading: authLoading } = useAuth();
  const [data, setData] = useState<MyActivitiesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: "loading" | "refresh") => {
      if (!token) {
        setData(null);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (mode === "loading") setLoading(true);
      else setRefreshing(true);
      setError(null);
      try {
        const result = await api.getMyActivities(token);
        setData(result);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Не удалось загрузить ваши встречи.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token],
  );

  useFocusEffect(
    useCallback(() => {
      void load("refresh");
    }, [load]),
  );

  if (authLoading) {
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  if (!token || !user) {
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <Text style={styles.title}>Мои встречи</Text>
        <EmptyState
          title="Войдите, чтобы видеть свои планы"
          description="После входа здесь появятся встречи и события, на которые вы записаны, и ваши собственные организации."
          actionTitle="Войти или зарегистрироваться"
          onAction={() => router.push("/login")}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <Text style={styles.title}>Мои встречи</Text>
      {loading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={() => void load("loading")} />
      ) : (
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
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
              <Button title="Повторить" variant="ghost" onPress={() => void load("refresh")} />
            </View>
          ) : null}

          <Text style={styles.sectionTitle}>Ближайшие</Text>
          {data && data.upcoming.length > 0 ? (
            <View style={styles.list}>
              {data.upcoming.map((activity) => (
                <ActivityCard
                  key={activity.id}
                  activity={activity}
                  onPress={() => router.push(`/activity/${activity.id}`)}
                />
              ))}
            </View>
          ) : (
            <EmptyState
              title="Пока вы никуда не идёте"
              description="Откройте афишу и выберите встречу или событие — запись занимает пару секунд."
              actionTitle="Смотреть афишу"
              onAction={() => router.navigate("/")}
            />
          )}

          {data && data.archive.length > 0 ? (
            <>
              <Text style={[styles.sectionTitle, { marginTop: 24 }]}>Архив</Text>
              <View style={styles.list}>
                {data.archive.map((activity) => (
                  <ActivityCard
                    key={activity.id}
                    activity={activity}
                    onPress={() => router.push(`/activity/${activity.id}`)}
                  />
                ))}
              </View>
            </>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: colors.ink,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    letterSpacing: -0.5,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 28,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.ink,
    marginBottom: 10,
  },
  list: {
    gap: 12,
  },
  errorBox: {
    marginBottom: 14,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.dangerBg,
    gap: 4,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
  },
});
