import { Link, Stack } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "../src/theme";

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Страница не найдена" }} />
      <View style={styles.container}>
        <Text style={styles.title}>Такой страницы нет</Text>
        <Text style={styles.text}>Возможно, ссылка устарела или была удалена.</Text>
        <Link href="/" style={styles.link}>
          Вернуться в афишу
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: colors.bg,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.ink,
  },
  text: {
    marginTop: 8,
    fontSize: 14,
    color: colors.muted,
    textAlign: "center",
  },
  link: {
    marginTop: 18,
    fontSize: 15,
    fontWeight: "700",
    color: colors.accent,
  },
});
