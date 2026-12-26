import { Image, StyleSheet, Text, View } from "react-native";
import { API_BASE_URL } from "../api";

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
  image,
  size = 36,
}: {
  name: string;
  seed?: string;
  image?: string | null;
  size?: number;
}) {
  const label = name.trim() || "Гость";
  const rounded = { width: size, height: size, borderRadius: size / 2 };

  if (image) {
    return (
      <Image
        source={{ uri: `${API_BASE_URL}/api/avatar-image/${encodeURIComponent(image)}` }}
        style={[styles.image, rounded]}
        accessibilityIgnoresInvertColors
      />
    );
  }

  return (
    <View
      style={[
        styles.avatar,
        rounded,
        {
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
  image: {
    backgroundColor: "#E4E7EC",
    flexShrink: 0,
  },
  text: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
});
