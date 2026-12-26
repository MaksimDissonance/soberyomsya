import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../src/theme";

function iconColor(color: unknown): string {
  return typeof color === "string" ? color : colors.muted;
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Афиша",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" size={size} color={iconColor(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="my"
        options={{
          title: "Мои",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="calendar-outline" size={size} color={iconColor(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Профиль",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={iconColor(color)} />
          ),
        }}
      />
    </Tabs>
  );
}
