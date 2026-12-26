import { z } from "zod";
import { createAvatar } from "@dicebear/core";
import { avataaars } from "@dicebear/collection";

export const AVATAR_SKIN_VALUES = [
  "ffdbb4",
  "edb98a",
  "f8d25c",
  "fd9841",
  "d08b5b",
  "ae5d29",
  "614335",
] as const;
export type AvatarSkinColor = (typeof AVATAR_SKIN_VALUES)[number];
export const AVATAR_SKIN_LABELS: Record<AvatarSkinColor, string> = {
  ffdbb4: "Фарфоровая",
  edb98a: "Светлая",
  f8d25c: "Тёплая",
  fd9841: "Золотистая",
  d08b5b: "Смуглая",
  ae5d29: "Тёмно-смуглая",
  "614335": "Тёмная",
};

export const AVATAR_HAIR_COLOR_VALUES = [
  "2c1b18",
  "4a312c",
  "724133",
  "a55728",
  "b58143",
  "d6b370",
  "c93305",
  "e8e1e1",
  "f59797",
  "ecdcbf",
] as const;
export type AvatarHairColor = (typeof AVATAR_HAIR_COLOR_VALUES)[number];
export const AVATAR_HAIR_COLOR_LABELS: Record<AvatarHairColor, string> = {
  "2c1b18": "Чёрные",
  "4a312c": "Тёмно-каштановые",
  "724133": "Каштановые",
  a55728: "Коричневые",
  b58143: "Русые",
  d6b370: "Светло-русые",
  c93305: "Рыжие",
  e8e1e1: "Седые",
  f59797: "Розовые",
  ecdcbf: "Платиновые",
};

export const AVATAR_TOP_VALUES = [
  "shortFlat",
  "shortRound",
  "shortWaved",
  "theCaesar",
  "sides",
  "bob",
  "bun",
  "longButNotTooLong",
  "curvy",
  "curly",
  "bigHair",
  "straight01",
  "fro",
  "froBand",
  "dreads",
  "shaggy",
  "miaWallace",
  "frizzle",
  "shavedSides",
  "hijab",
  "turban",
  "hat",
  "winterHat1",
] as const;
export type AvatarTop = (typeof AVATAR_TOP_VALUES)[number];
export const AVATAR_TOP_LABELS: Record<AvatarTop, string> = {
  shortFlat: "Короткая стрижка",
  shortRound: "Круглая стрижка",
  shortWaved: "Волнистая стрижка",
  theCaesar: "Стрижка «Цезарь»",
  sides: "Короткие виски",
  bob: "Каре",
  bun: "Пучок",
  longButNotTooLong: "Длинные",
  curvy: "Волнистые длинные",
  curly: "Кудри",
  bigHair: "Объёмные волосы",
  straight01: "Прямые длинные",
  fro: "Афро",
  froBand: "Афро с повязкой",
  dreads: "Дреды",
  shaggy: "Небрежная стрижка",
  miaWallace: "Каре с чёлкой",
  frizzle: "Кудряшки",
  shavedSides: "Выбритые виски",
  hijab: "Хиджаб",
  turban: "Тюрбан",
  hat: "Шляпа",
  winterHat1: "Шапка",
};

export const AVATAR_FACIAL_HAIR_VALUES = [
  "none",
  "beardLight",
  "beardMedium",
  "beardMajestic",
  "moustacheFancy",
  "moustacheMagnum",
] as const;
export type AvatarFacialHair = (typeof AVATAR_FACIAL_HAIR_VALUES)[number];
export const AVATAR_FACIAL_HAIR_LABELS: Record<AvatarFacialHair, string> = {
  none: "Без растительности",
  beardLight: "Лёгкая щетина",
  beardMedium: "Борода",
  beardMajestic: "Густая борода",
  moustacheFancy: "Усы",
  moustacheMagnum: "Пышные усы",
};

export const AVATAR_GLASSES_VALUES = [
  "none",
  "round",
  "prescription01",
  "prescription02",
  "wayfarers",
  "sunglasses",
] as const;
export type AvatarGlasses = (typeof AVATAR_GLASSES_VALUES)[number];
export const AVATAR_GLASSES_LABELS: Record<AvatarGlasses, string> = {
  none: "Без очков",
  round: "Круглые",
  prescription01: "Тонкая оправа",
  prescription02: "Плотная оправа",
  wayfarers: "Классические",
  sunglasses: "Солнечные",
};

export const AVATAR_CLOTHING_VALUES = [
  "hoodie",
  "shirtCrewNeck",
  "collarAndSweater",
  "blazerAndShirt",
  "overall",
  "graphicShirt",
] as const;
export type AvatarClothing = (typeof AVATAR_CLOTHING_VALUES)[number];
export const AVATAR_CLOTHING_LABELS: Record<AvatarClothing, string> = {
  hoodie: "Худи",
  shirtCrewNeck: "Футболка",
  collarAndSweater: "Свитер с воротником",
  blazerAndShirt: "Пиджак и рубашка",
  overall: "Комбинезон",
  graphicShirt: "Футболка с принтом",
};

export const AVATAR_CLOTHES_COLOR_VALUES = [
  "262e33",
  "5199e4",
  "65c9ff",
  "25557c",
  "929598",
  "ff5c5c",
  "ffafb9",
  "ffffb1",
  "a7ffc4",
  "ffffff",
] as const;
export type AvatarClothesColor = (typeof AVATAR_CLOTHES_COLOR_VALUES)[number];
export const AVATAR_CLOTHES_COLOR_LABELS: Record<AvatarClothesColor, string> = {
  "262e33": "Графит",
  "5199e4": "Голубой",
  "65c9ff": "Небесный",
  "25557c": "Синий",
  "929598": "Серый",
  ff5c5c: "Красный",
  ffafb9: "Розовый",
  ffffb1: "Жёлтый",
  a7ffc4: "Мятный",
  ffffff: "Белый",
};

export const avatarConfigSchema = z.object({
  v: z.literal(1),
  skinColor: z.enum(AVATAR_SKIN_VALUES),
  top: z.enum(AVATAR_TOP_VALUES),
  hairColor: z.enum(AVATAR_HAIR_COLOR_VALUES),
  facialHair: z.enum(AVATAR_FACIAL_HAIR_VALUES),
  glasses: z.enum(AVATAR_GLASSES_VALUES),
  clothing: z.enum(AVATAR_CLOTHING_VALUES),
  clothesColor: z.enum(AVATAR_CLOTHES_COLOR_VALUES),
});

export type AvatarConfig = z.infer<typeof avatarConfigSchema>;

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  v: 1,
  skinColor: "edb98a",
  top: "shortFlat",
  hairColor: "4a312c",
  facialHair: "none",
  glasses: "none",
  clothing: "hoodie",
  clothesColor: "5199e4",
};

export function parseAvatarConfig(raw: string | null | undefined): AvatarConfig | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    const result = avatarConfigSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function serializeAvatarConfig(config: AvatarConfig): string {
  return JSON.stringify(avatarConfigSchema.parse(config));
}

/** SVG-аватар по конфигурации: используется API-маршрутом и клиентским превью. */
export function avatarSvg(config: AvatarConfig, seed = "soberyomsya"): string {
  return createAvatar(avataaars, {
    seed,
    skinColor: [config.skinColor],
    top: [config.top],
    hairColor: [config.hairColor],
    facialHair: config.facialHair === "none" ? [] : [config.facialHair],
    facialHairProbability: config.facialHair === "none" ? 0 : 100,
    facialHairColor: [config.hairColor],
    accessories: config.glasses === "none" ? [] : [config.glasses],
    accessoriesProbability: config.glasses === "none" ? 0 : 100,
    accessoriesColor: ["262e33"],
    clothing: [config.clothing],
    clothesColor: [config.clothesColor],
    clothingGraphic: ["hola"],
    eyes: ["default"],
    eyebrows: ["defaultNatural"],
    mouth: ["smile"],
    backgroundColor: [],
  }).toString();
}

export function avatarDataUri(config: AvatarConfig, seed = "soberyomsya"): string {
  const svg = avatarSvg(config, seed);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Кодирует конфигурацию аватара в короткий base64url-параметр для URL. */
export function encodeAvatarConfigParam(config: AvatarConfig): string {
  const json = serializeAvatarConfig(config);
  return btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function parseAvatarConfigParam(raw: string | null | undefined): AvatarConfig | null {
  if (!raw || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
  try {
    const base64 = raw.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    return parseAvatarConfig(atob(padded));
  } catch {
    return null;
  }
}

/**
 * URL аватара для <img>: SVG генерируется на сервере и кешируется браузером
 * на год, поэтому HTML страницы не раздувается десятками килобайт data-URI.
 */
export function avatarImageUrl(config: AvatarConfig, seed = "soberyomsya"): string {
  const params = new URLSearchParams({
    c: encodeAvatarConfigParam(config),
    s: seed.slice(0, 80),
  });
  return `/api/avatar?${params.toString()}`;
}

/** URL загруженного пользователем фото-аватара. */
export function customAvatarUrl(filename: string): string {
  return `/api/avatar-image/${encodeURIComponent(filename)}`;
}

export function avatarOptions<T extends string>(
  values: readonly T[],
  labels: Record<T, string>,
): Array<{ value: T; label: string }> {
  return values.map((value) => ({ value, label: labels[value] }));
}

export const SKIN_COLOR_OPTIONS = avatarOptions(AVATAR_SKIN_VALUES, AVATAR_SKIN_LABELS);
export const HAIR_COLOR_OPTIONS = avatarOptions(AVATAR_HAIR_COLOR_VALUES, AVATAR_HAIR_COLOR_LABELS);
export const TOP_OPTIONS = avatarOptions(AVATAR_TOP_VALUES, AVATAR_TOP_LABELS);
export const FACIAL_HAIR_OPTIONS = avatarOptions(
  AVATAR_FACIAL_HAIR_VALUES,
  AVATAR_FACIAL_HAIR_LABELS,
);
export const GLASSES_OPTIONS = avatarOptions(AVATAR_GLASSES_VALUES, AVATAR_GLASSES_LABELS);
export const CLOTHING_OPTIONS = avatarOptions(AVATAR_CLOTHING_VALUES, AVATAR_CLOTHING_LABELS);
export const CLOTHES_COLOR_OPTIONS = avatarOptions(
  AVATAR_CLOTHES_COLOR_VALUES,
  AVATAR_CLOTHES_COLOR_LABELS,
);
