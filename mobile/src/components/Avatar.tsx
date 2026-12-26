import { StyleSheet, Text, View } from "react-native";
import { colors } from "../theme";

const BACKGROUNDS = ["#2563EB", "#7C3AED", "#DB2777", "#EA580C", "#059669", "#0891B2"];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "?";
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
  return `${first}${last}`.toUpperCase();
}

function colorFor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return BACKGROUNDS[Math.abs(hash) % BACKGROUNDS.length]!;
}

export function Avatar({
  name,
  seed,
  size = 36,
}: {
  name: string;
  seed?: string;
  size?: number;
}) {
  const label = name.trim() || "Гость";
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colorFor(seed ?? label),
        },
      ]}
    >
      <Text style={[styles.text, { fontSize: Math.max(11, Math.round(size * 0.36)) }]}>
        {initials(label)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  text: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  fallback: {
    color: colors.ink,
  },
});
