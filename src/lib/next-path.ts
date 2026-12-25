const AUTH_PATHS = ["/login", "/signup", "/forgot-password", "/reset-password", "/welcome"];

export function safeNextPath(raw: FormDataEntryValue | string | null | undefined): string {
  if (typeof raw !== "string") return "/";
  const value = raw.trim();
  if (!value.startsWith("/")) return "/";
  if (value.startsWith("//")) return "/";
  if (value.includes("\\")) return "/";
  if (/[\u0000-\u001f\u007f]/.test(value)) return "/";
  if (
    AUTH_PATHS.some(
      (path) => value === path || value.startsWith(`${path}?`) || value.startsWith(`${path}#`),
    )
  ) {
    return "/";
  }
  return value;
}
