"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { trackYmGoal, YM_GOALS } from "@/lib/analytics";

export function ShareButton({ title, className }: { title: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = window.location.href.split("?")[0]!.split("#")[0]!;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        trackYmGoal(YM_GOALS.shareActivity);
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      trackYmGoal(YM_GOALS.shareActivity);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Скопируйте ссылку на встречу:", url);
    }
  };

  return (
    <button type="button" className={className ?? "btn btn-outline btn-sm"} onClick={handleShare}>
      {copied ? <Check size={15} aria-hidden="true" /> : <Share2 size={15} aria-hidden="true" />}
      {copied ? "Ссылка скопирована" : "Поделиться"}
    </button>
  );
}
