import type { ComponentProps } from "react";
import {
  Dices,
  Dumbbell,
  Footprints,
  GraduationCap,
  Landmark,
  Palette,
  Sparkles,
} from "lucide-react";
import type { Category } from "@/lib/constants";

const ICONS: Record<Category, typeof Dices> = {
  board_games: Dices,
  walks: Footprints,
  sport: Dumbbell,
  culture: Landmark,
  creativity: Palette,
  learning: GraduationCap,
  other: Sparkles,
};

export function CategoryIcon({
  category,
  size = 16,
  ...props
}: { category: Category } & Omit<ComponentProps<typeof Dices>, "size"> & { size?: number }) {
  const Icon = ICONS[category];
  return <Icon size={size} aria-hidden="true" {...props} />;
}
