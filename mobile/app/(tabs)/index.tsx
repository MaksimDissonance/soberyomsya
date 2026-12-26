import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { api, ApiError } from "../../src/api";
import { useAuth } from "../../src/auth";
import { ActivityCard } from "../../src/components/ActivityCard";
import { CityPickerModal } from "../../src/components/CityPickerModal";
import { EmptyState, ErrorState } from "../../src/components/EmptyState";
import { Chip } from "../../src/components/ui";
import { colors } from "../../src/theme";
import type { CatalogResponse } from "../../src/types";

const CATEGORIES = [
  { value: null, label: "Все" },
  { value: "board_games", label: "Настолки" },
  { value: "walks", label: "Прогулки" },
  { value: "sport", label: "Спорт" },
  { value: "creativity", label: "Творчество" },
  { value: "culture", label: "Культура" },
  { value: "learning", label: "Обучение" },
];

export default function HomeScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [when, setWhen] = useState<"today" | "weekend" | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cityPicker, setCityPicker] = useState(false);
  const requestSeq = useRef(0);

  const load = useCallback(
    async (mode: "loading" | "refresh") => {
      const seq = ++requestSeq.current;
      if (mode === "loading") setLoading(true);
      else setRefreshing(true);
      setError(null);
      try {
        const result = await api.getCatalog({ city, category, when }, token);
        if (seq === requestSeq.current) setCatalog(result);
      } catch (err) {
        if (seq === requestSeq.current) {
          setError(err instanceof ApiError ? err.message : "Не удалось загрузить афишу.");
        }
      } finally {
        if (seq === requestSeq.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [token, city, category, when],
  );

  useEffect(() => {
    void load("loading");
  }, [load]);

  const cities = catalog?.cities?.length ? catalog.cities : ["Москва"];
  const activities = catalog?.activities ?? [];
  const hasFilters = Boolean(city || category || when);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.brandBlock}>
          <Text style={styles.brand}>
            Соберёмся<Text style={{ color: colors.accent }}>.</Text>
          </Text>
          <Text style={styles.tagline}>Живые планы рядом с вами</Text>
        </View>
        <Pressable
          style={styles.cityButton}
          onPress={() => setCityPicker(true)}
          accessibilityRole="button"
          accessibilityLabel={`Город: ${city ?? "Все города"}`}
        >
          <Ionicons name="location-outline" size={17} color={colors.ink} />
          <Text style={styles.cityLabel} numberOfLines={1}>
            {city ?? "Все города"}
          </Text>
          <Ionicons name="chevron-down" size={15} color={colors.muted} />
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoriesScroll}
        contentContainerStyle={styles.chipsRow}
      >
        {CATEGORIES.map((item) => (
          <Chip
            key={item.value ?? "all"}
            label={item.label}
            active={category === item.value}
            onPress={() => setCategory(item.value)}
          />
        ))}
      </ScrollView>

      <View style={styles.quickRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.quickScroll}
          contentContainerStyle={styles.quickChips}
        >
          <Chip
            label="Сегодня"
            active={when === "today"}
            onPress={() => setWhen(when === "today" ? null : "today")}
          >
            <Ionicons
              name="today-outline"
              size={14}
              color={when === "today" ? colors.surface : colors.ink}
            />
          </Chip>
          <Chip
            label="Выходные"
            active={when === "weekend"}
            onPress={() => setWhen(when === "weekend" ? null : "weekend")}
          >
            <Ionicons
              name="calendar-outline"
              size={14}
              color={when === "weekend" ? colors.surface : colors.ink}
            />
          </Chip>
        </ScrollView>
        <Text style={styles.found} numberOfLines={1}>
          {catalog ? `Найдено: ${activities.length}` : ""}
        </Text>
      </View>

      {loading && !catalog ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Загружаем афишу…</Text>
        </View>
      ) : error && !catalog ? (
        <ErrorState message={error} onRetry={() => void load("loading")} />
      ) : (
        <FlatList
          data={activities}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load("refresh")}
              tintColor={colors.accent}
            />
          }
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          renderItem={({ item }) => (
            <ActivityCard
              activity={item}
              onPress={() => router.push(`/activity/${item.id}`)}
            />
          )}
          ListHeaderComponent={
            error ? (
              <View style={styles.inlineError}>
                <Text style={styles.inlineErrorText}>{error}</Text>
                <Pressable onPress={() => void load("refresh")}>
                  <Text style={styles.retryLink}>Повторить</Text>
                </Pressable>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyState
              title="Пока ничего не нашлось"
              description={
                hasFilters
                  ? "Попробуйте выбрать другой город, категорию или дату."
                  : "Скоро здесь появятся встречи и события. Загляните позже или создайте свою встречу на сайте."
              }
              actionTitle={hasFilters ? "Сбросить фильтры" : undefined}
              onAction={
                hasFilters
                  ? () => {
                      setCity(null);
                      setCategory(null);
                      setWhen(null);
                    }
                  : undefined
              }
            />
          }
        />
      )}

      <CityPickerModal
        visible={cityPicker}
        title="Выберите город"
        allLabel="Все города"
        placeholder="Найти город"
        options={cities}
        value={city}
        onSelect={(next) => setCity(next)}
        onClose={() => setCityPicker(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  brandBlock: {
    flexShrink: 1,
  },
  brand: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.6,
    color: colors.ink,
  },
  tagline: {
    marginTop: 2,
    fontSize: 11,
    color: colors.muted,
  },
  cityButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    minHeight: 42,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    maxWidth: 170,
  },
  cityLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.ink,
    flexShrink: 1,
  },
  categoriesScroll: {
    flexGrow: 0,
    height: 46,
  },
  chipsRow: {
    paddingHorizontal: 16,
    alignItems: "center",
    gap: 8,
  },
  quickRow: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  quickScroll: {
    flexGrow: 0,
    height: 42,
  },
  quickChips: {
    gap: 8,
    alignItems: "center",
    flexGrow: 1,
  },
  found: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: {
    color: colors.muted,
    fontSize: 14,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    flexGrow: 1,
  },
  inlineError: {
    marginBottom: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.dangerBg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  inlineErrorText: {
    color: colors.danger,
    fontSize: 13,
    flex: 1,
  },
  retryLink: {
    color: colors.danger,
    fontWeight: "700",
    fontSize: 13,
  },
});
