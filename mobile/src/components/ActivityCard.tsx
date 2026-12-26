import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ActivityCardData } from "../types";
import {
  availabilityMeta,
  categoryLabels,
  colors,
  formatDate,
  participantsLabel,
  tones,
} from "../theme";
import { Avatar } from "./Avatar";
import { Badge } from "./ui";

export function ActivityCard({
  activity,
  onPress,
}: {
  activity: ActivityCardData;
  onPress: () => void;
}) {
  const meta = availabilityMeta[activity.availability] ?? availabilityMeta.confirmed;
  const tone = tones[meta.tone];
  const place = `${activity.city}${activity.district ? `, ${activity.district}` : ""}, ${activity.place}`;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.categoryChip}>
          <Text style={styles.categoryText}>
            {categoryLabels[activity.category] ?? activity.category}
          </Text>
        </View>
        <Badge label={meta.label} bg={tone.bg} fg={tone.fg} />
      </View>

      <Text style={styles.title} numberOfLines={3}>
        {activity.title}
      </Text>

      <View style={styles.rows}>
        <Text style={styles.date}>{formatDate(activity.startsAt)}</Text>
        <Text style={styles.place} numberOfLines={2}>
          {place}
        </Text>
      </View>

      <View style={styles.footer}>
        <Text style={styles.count}>
          {participantsLabel(activity.participantsCount, activity.maxParticipants)}
        </Text>
        <View style={styles.organizer}>
          <Avatar
            name={activity.organizer.displayName}
            seed={activity.organizer.id}
            image={activity.organizer.avatarImage}
            size={22}
          />
          <Text style={styles.organizerName} numberOfLines={1}>
            {activity.organizer.displayName}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  cardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.995 }],
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  categoryChip: {
    backgroundColor: colors.accentSoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexShrink: 1,
  },
  categoryText: {
    color: colors.accentSoftInk,
    fontSize: 12,
    fontWeight: "700",
  },
  title: {
    color: colors.ink,
    fontSize: 19,
    lineHeight: 24,
    fontWeight: "800",
  },
  rows: {
    gap: 3,
  },
  date: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "600",
  },
  place: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  footer: {
    marginTop: 4,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  count: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "700",
  },
  organizer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  organizerName: {
    color: colors.muted,
    fontSize: 12,
    maxWidth: 130,
  },
});
