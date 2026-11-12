"use client";

import * as React from "react";
import { Loader2Icon, UploadIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Uploads go to Strapi's media library (via /api/upload). These replace the
 * UploadThing helpers the old CMS used, with the same call shapes.
 */

export type UploadedFile = { url: string; name: string; key: string };

export async function uploadFiles(_endpoint: string, opts: { files: File[] }): Promise<UploadedFile[]> {
  const form = new FormData();
  for (const f of opts.files) form.append("files", f, f.name);
  const res = await fetch("/api/upload", { method: "POST", body: form });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) throw new Error(json?.error || `Upload failed (${res.status})`);
  return (json.data as { url: string; name: string }[]).map((f) => ({ ...f, key: f.url }));
}

export function UploadButton({
  onClientUploadComplete,
  onUploadError,
  appearance,
  accept = "image/png,image/jpeg,image/webp,image/gif",
  label = "Choose image",
}: {
  endpoint?: string;
  onClientUploadComplete?: (res: UploadedFile[]) => void;
  onUploadError?: (error: Error) => void;
  appearance?: { button?: string; allowedContent?: string };
  accept?: string;
  label?: string;
}) {
  const input = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);

  return (
    <div className="flex flex-col items-start gap-1.5">
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBusy(true);
          try {
            onClientUploadComplete?.(await uploadFiles("imageUploader", { files: [file] }));
          } catch (err) {
            onUploadError?.(err instanceof Error ? err : new Error(String(err)));
          } finally {
            setBusy(false);
          }
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className={cn(
          "inline-flex items-center gap-2 text-sm font-medium disabled:opacity-60",
          appearance?.button || "bg-primary text-primary-foreground hover:bg-primary/90 rounded-md px-4 py-2"
        )}
      >
        {busy ? <Loader2Icon className="size-4 animate-spin" /> : <UploadIcon className="size-4" />}
        {busy ? "Uploading…" : label}
      </button>
      <span className={cn("text-xs text-muted-foreground", appearance?.allowedContent)}>PNG, JPG, WebP or GIF, up to 8 MB</span>
    </div>
  );
}
