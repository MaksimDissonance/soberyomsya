"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Shuffle, Trash2 } from "lucide-react";
import { removeAvatarAction, uploadAvatarAction } from "@/app/actions/profile";
import {
  AVATAR_CLOTHES_COLOR_LABELS,
  AVATAR_CLOTHING_LABELS,
  AVATAR_FACIAL_HAIR_LABELS,
  AVATAR_GLASSES_LABELS,
  AVATAR_HAIR_COLOR_LABELS,
  AVATAR_SKIN_LABELS,
  AVATAR_TOP_LABELS,
  CLOTHES_COLOR_OPTIONS,
  CLOTHING_OPTIONS,
  DEFAULT_AVATAR_CONFIG,
  FACIAL_HAIR_OPTIONS,
  GLASSES_OPTIONS,
  HAIR_COLOR_OPTIONS,
  SKIN_COLOR_OPTIONS,
  TOP_OPTIONS,
  avatarDataUri,
  customAvatarUrl,
  parseAvatarConfig,
  serializeAvatarConfig,
  type AvatarConfig,
} from "@/lib/avatar";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

function randomOf<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

export function AvatarPicker({
  initialConfig,
  initialImage = null,
}: {
  initialConfig: string;
  initialImage?: string | null;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [config, setConfig] = useState<AvatarConfig>(
    () => parseAvatarConfig(initialConfig) ?? DEFAULT_AVATAR_CONFIG,
  );
  const [uploadedImage, setUploadedImage] = useState<string | null>(initialImage);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const serialized = serializeAvatarConfig(config);
  const generatedPreview = useMemo(() => avatarDataUri(config, "preview"), [config]);
  const preview = uploadedImage ? customAvatarUrl(uploadedImage) : generatedPreview;

  const update = <K extends keyof AvatarConfig>(key: K, value: AvatarConfig[K]) => {
    setConfig((previous) => ({ ...previous, [key]: value }));
  };

  const randomize = () => {
    setConfig({
      v: 1,
      skinColor: randomOf(SKIN_COLOR_OPTIONS).value,
      top: randomOf(TOP_OPTIONS).value,
      hairColor: randomOf(HAIR_COLOR_OPTIONS).value,
      facialHair: randomOf(FACIAL_HAIR_OPTIONS).value,
      glasses: randomOf(GLASSES_OPTIONS).value,
      clothing: randomOf(CLOTHING_OPTIONS).value,
      clothesColor: randomOf(CLOTHES_COLOR_OPTIONS).value,
    });
  };

  const openFileDialog = () => {
    setUploadError(null);
    setUploadNotice(null);
    fileInputRef.current?.click();
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setUploadNotice(null);
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setUploadError("Можно загрузить только JPG, PNG или WebP.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setUploadError("Фото слишком большое. Максимум 5 МБ.");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.set("avatar", file);
      const result = await uploadAvatarAction(formData);
      if (result.ok && result.avatarImage) {
        setUploadedImage(result.avatarImage);
        setUploadNotice(result.message ?? "Фото обновлено.");
        router.refresh();
      } else {
        setUploadError(result.message ?? "Не удалось загрузить фото.");
      }
    } catch {
      setUploadError("Не удалось загрузить фото. Попробуйте ещё раз.");
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    setUploadError(null);
    setUploadNotice(null);
    setRemoving(true);
    try {
      const result = await removeAvatarAction();
      if (result.ok) {
        setUploadedImage(null);
        setUploadNotice("Фото удалено — вернули иллюстрированный аватар.");
        router.refresh();
      } else {
        setUploadError(result.message ?? "Не удалось удалить фото.");
      }
    } catch {
      setUploadError("Не удалось удалить фото. Попробуйте ещё раз.");
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-4">
      <input type="hidden" name="avatarConfig" value={serialized} />
      <div className="grid gap-5 sm:grid-cols-[210px_minmax(0,1fr)] sm:items-start">
        <div
          className="flex flex-col items-center gap-3 rounded-[var(--radius-card)] border p-4"
          style={{ borderColor: "var(--border)", background: "var(--hero-bg)" }}
        >
          <div
            className="relative flex h-36 w-36 items-center justify-center overflow-hidden rounded-full border-4"
            style={{ borderColor: "var(--surface)", background: "var(--surface)", boxShadow: "var(--shadow-soft)" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              alt="Предпросмотр аватара"
              width={144}
              height={144}
              className="h-full w-full object-cover"
              draggable={false}
            />
          </div>
          <p className="text-center text-xs font-semibold text-muted">
            Так вас увидят в профиле и чате
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            aria-label="Загрузить фото аватара"
            disabled={uploading || removing}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              void handleFile(file);
            }}
          />

          {uploadedImage ? (
            <div className="flex w-full flex-col gap-2">
              <button
                type="button"
                className="btn btn-outline btn-sm btn-block"
                onClick={openFileDialog}
                disabled={uploading || removing}
              >
                <ImagePlus size={15} aria-hidden="true" />
                {uploading ? "Загружаем…" : "Заменить фото"}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-block"
                onClick={() => void handleRemove()}
                disabled={uploading || removing}
              >
                <Trash2 size={15} aria-hidden="true" />
                {removing ? "Удаляем…" : "Удалить фото"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm btn-block"
              onClick={openFileDialog}
              disabled={uploading || removing}
            >
              <ImagePlus size={15} aria-hidden="true" />
              {uploading ? "Загружаем…" : "Загрузить фото"}
            </button>
          )}
          <button type="button" className="btn btn-outline btn-sm" onClick={randomize}>
            <Shuffle size={14} aria-hidden="true" />
            Случайный вариант
          </button>
          <p className="hint text-center">
            JPG, PNG или WebP до 5 МБ. Фото обрежется в квадрат 512×512, лишние метаданные
            удаляются.
          </p>
          {uploadError && (
            <p className="field-error text-center" role="alert">
              {uploadError}
            </p>
          )}
          {uploadNotice && (
            <p
              className="text-center text-xs font-semibold"
              role="status"
              style={{ color: "var(--success-ink)" }}
            >
              {uploadNotice}
            </p>
          )}
        </div>

        <div className="space-y-4">
          {uploadedImage && (
            <div
              className="rounded-[var(--radius-control)] border p-3 text-xs leading-relaxed text-muted"
              style={{ borderColor: "var(--border)", background: "var(--surface)" }}
            >
              Сейчас показывается загруженное фото. Иллюстрированный вариант ниже сохранится в
              профиле и появится, если удалить фото.
            </div>
          )}
          <div>
            <p className="label" id="avatar-skin-label">
              Тон кожи
            </p>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="avatar-skin-label">
              {SKIN_COLOR_OPTIONS.map((option) => {
                const active = config.skinColor === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={AVATAR_SKIN_LABELS[option.value]}
                    aria-pressed={active}
                    title={AVATAR_SKIN_LABELS[option.value]}
                    onClick={() => update("skinColor", option.value)}
                    className="h-8 w-8 rounded-full transition-transform hover:scale-110"
                    style={{
                      background: `#${option.value}`,
                      boxShadow: active
                        ? "0 0 0 2px var(--surface), 0 0 0 4px var(--accent)"
                        : "inset 0 0 0 1px color-mix(in srgb, var(--ink) 14%, transparent)",
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div>
            <p className="label" id="avatar-hair-label">
              Цвет волос
            </p>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="avatar-hair-label">
              {HAIR_COLOR_OPTIONS.map((option) => {
                const active = config.hairColor === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={AVATAR_HAIR_COLOR_LABELS[option.value]}
                    aria-pressed={active}
                    title={AVATAR_HAIR_COLOR_LABELS[option.value]}
                    onClick={() => update("hairColor", option.value)}
                    className="h-8 w-8 rounded-full transition-transform hover:scale-110"
                    style={{
                      background: `#${option.value}`,
                      boxShadow: active
                        ? "0 0 0 2px var(--surface), 0 0 0 4px var(--accent)"
                        : "inset 0 0 0 1px color-mix(in srgb, var(--ink) 14%, transparent)",
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="avatar-top" className="label">
                Причёска
              </label>
              <select
                id="avatar-top"
                className="select"
                value={config.top}
                onChange={(event) =>
                  update("top", event.target.value as AvatarConfig["top"])
                }
              >
                {TOP_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {AVATAR_TOP_LABELS[option.value]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="avatar-facial-hair" className="label">
                Борода и усы
              </label>
              <select
                id="avatar-facial-hair"
                className="select"
                value={config.facialHair}
                onChange={(event) =>
                  update("facialHair", event.target.value as AvatarConfig["facialHair"])
                }
              >
                {FACIAL_HAIR_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {AVATAR_FACIAL_HAIR_LABELS[option.value]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="avatar-glasses" className="label">
                Очки
              </label>
              <select
                id="avatar-glasses"
                className="select"
                value={config.glasses}
                onChange={(event) =>
                  update("glasses", event.target.value as AvatarConfig["glasses"])
                }
              >
                {GLASSES_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {AVATAR_GLASSES_LABELS[option.value]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="avatar-clothing" className="label">
                Одежда
              </label>
              <select
                id="avatar-clothing"
                className="select"
                value={config.clothing}
                onChange={(event) =>
                  update("clothing", event.target.value as AvatarConfig["clothing"])
                }
              >
                {CLOTHING_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {AVATAR_CLOTHING_LABELS[option.value]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <p className="label" id="avatar-clothes-label">
              Цвет одежды
            </p>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="avatar-clothes-label">
              {CLOTHES_COLOR_OPTIONS.map((option) => {
                const active = config.clothesColor === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={AVATAR_CLOTHES_COLOR_LABELS[option.value]}
                    aria-pressed={active}
                    title={AVATAR_CLOTHES_COLOR_LABELS[option.value]}
                    onClick={() => update("clothesColor", option.value)}
                    className="h-8 w-8 rounded-full transition-transform hover:scale-110"
                    style={{
                      background: `#${option.value}`,
                      boxShadow: active
                        ? "0 0 0 2px var(--surface), 0 0 0 4px var(--accent)"
                        : "inset 0 0 0 1px color-mix(in srgb, var(--ink) 14%, transparent)",
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
