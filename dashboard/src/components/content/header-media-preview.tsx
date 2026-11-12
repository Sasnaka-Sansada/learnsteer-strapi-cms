"use client";

import * as React from "react";
import { HeaderMedia } from "@/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ImageIcon,
  VideoIcon,
  LinkIcon,
  ExternalLinkIcon,
  SparklesIcon,
  XCircleIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface HeaderMediaPreviewProps {
  value?: HeaderMedia;
  onChange: (media: HeaderMedia | undefined) => void;
}

export function HeaderMediaPreview({ value, onChange }: HeaderMediaPreviewProps) {
  const [url, setUrl] = React.useState(value?.url || "");
  const [type, setType] = React.useState<"image" | "video" | "link">(
    value?.type || "image"
  );
  const [caption, setCaption] = React.useState(value?.caption || "");

  // Detect type from URL heuristics
  const detectMediaType = (inputUrl: string): "image" | "video" | "link" => {
    if (!inputUrl) return "image";
    if (
      inputUrl.includes("youtube.com") ||
      inputUrl.includes("youtu.be") ||
      inputUrl.includes("vimeo.com") ||
      inputUrl.endsWith(".mp4") ||
      inputUrl.endsWith(".webm")
    ) {
      return "video";
    }
    if (
      inputUrl.match(/\.(jpeg|jpg|gif|png|webp|svg)($|\?)/i) ||
      inputUrl.includes("images.unsplash.com")
    ) {
      return "image";
    }
    return "link";
  };

  const handleUrlChange = (newUrl: string) => {
    setUrl(newUrl);
    if (!newUrl) {
      onChange(undefined);
      return;
    }
    const detectedType = detectMediaType(newUrl);
    setType(detectedType);
    onChange({
      type: detectedType,
      url: newUrl,
      caption,
    });
  };

  const handleTypeChange = (newType: "image" | "video" | "link") => {
    setType(newType);
    if (url) {
      onChange({
        type: newType,
        url,
        caption,
      });
    }
  };

  const handlePreset = (presetUrl: string, presetType: "image" | "video" | "link", presetCaption: string) => {
    setUrl(presetUrl);
    setType(presetType);
    setCaption(presetCaption);
    onChange({
      type: presetType,
      url: presetUrl,
      caption: presetCaption,
    });
  };

  const getYoutubeEmbedUrl = (videoUrl: string) => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = videoUrl.match(regExp);
    if (match && match[2].length === 11) {
      return `https://www.youtube-nocookie.com/embed/${match[2]}`;
    }
    return videoUrl;
  };

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <Label className="text-sm font-semibold flex items-center gap-1.5">
            <SparklesIcon className="size-4 text-primary" />
            Header Media & Live Banner Preview
          </Label>
          <p className="text-xs text-muted-foreground">
            Attach an image, video lecture (YouTube/Vimeo), or previewable external documentation link.
          </p>
        </div>

        {/* Media Type Selector */}
        <div className="flex items-center gap-1 bg-muted p-1 rounded-md text-xs">
          <button
            type="button"
            onClick={() => handleTypeChange("image")}
            className={cn(
              "flex items-center gap-1 px-2.5 py-1 rounded-sm font-medium transition-all",
              type === "image"
                ? "bg-background text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ImageIcon className="size-3.5" />
            Image
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange("video")}
            className={cn(
              "flex items-center gap-1 px-2.5 py-1 rounded-sm font-medium transition-all",
              type === "video"
                ? "bg-background text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <VideoIcon className="size-3.5" />
            Video
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange("link")}
            className={cn(
              "flex items-center gap-1 px-2.5 py-1 rounded-sm font-medium transition-all",
              type === "link"
                ? "bg-background text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <LinkIcon className="size-3.5" />
            Web Link
          </button>
        </div>
      </div>

      {/* URL Input */}
      <div className="flex gap-2">
        <Input
          placeholder={
            type === "video"
              ? "Paste YouTube video link (e.g. https://www.youtube.com/watch?v=...)"
              : type === "image"
              ? "Paste illustration image URL (e.g. https://images.unsplash.com/...)"
              : "Paste interactive web link (e.g. https://nextjs.org/docs)"
          }
          value={url}
          onChange={(e) => handleUrlChange(e.target.value)}
          className="text-xs"
        />
        {url && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => handleUrlChange("")}
            className="size-9 shrink-0 text-muted-foreground hover:text-foreground"
          >
            <XCircleIcon className="size-4" />
          </Button>
        )}
      </div>

      {/* Preset Quick Picks */}
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <span>Quick Samples:</span>
        <button
          type="button"
          onClick={() =>
            handlePreset(
              "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1200",
              "image",
              "Modern Code Architecture Header"
            )
          }
          className="rounded border border-border/80 px-2 py-0.5 hover:bg-muted text-foreground transition-colors"
        >
          Tech Banner Image
        </button>
        <button
          type="button"
          onClick={() =>
            handlePreset(
              "https://www.youtube.com/watch?v=aircAruvnKk",
              "video",
              "Neural Networks & Deep Learning Visual Lecture"
            )
          }
          className="rounded border border-border/80 px-2 py-0.5 hover:bg-muted text-foreground transition-colors"
        >
          YouTube Video Lecture
        </button>
        <button
          type="button"
          onClick={() =>
            handlePreset(
              "https://nextjs.org/docs/app/building-your-application/data-fetching/server-actions-and-mutations",
              "link",
              "Official Next.js Server Actions Spec"
            )
          }
          className="rounded border border-border/80 px-2 py-0.5 hover:bg-muted text-foreground transition-colors"
        >
          Documentation Resource
        </button>
      </div>

      {/* Live Preview Box */}
      {url ? (
        <div className="mt-3 overflow-hidden rounded-lg border border-border/80 bg-muted/30">
          <div className="flex items-center justify-between border-b border-border/80 bg-muted/60 px-3 py-1.5 text-xs font-medium">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-[10px] uppercase font-bold">
                {type}
              </Badge>
              <span className="text-muted-foreground truncate max-w-sm">
                {url}
              </span>
            </div>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-primary hover:underline text-[11px]"
            >
              Open External
              <ExternalLinkIcon className="size-3" />
            </a>
          </div>

          <div className="p-3">
            {type === "video" ? (
              <div className="aspect-video w-full max-w-2xl mx-auto rounded-md overflow-hidden bg-black shadow-inner">
                {url.includes("youtube.com") || url.includes("youtu.be") ? (
                  <iframe
                    src={getYoutubeEmbedUrl(url)}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    title="Lesson Header Video Preview"
                  />
                ) : (
                  <video
                    src={url}
                    controls
                    className="w-full h-full object-contain"
                  />
                )}
              </div>
            ) : type === "image" ? (
              <div className="relative aspect-21/9 max-h-64 w-full rounded-md overflow-hidden bg-muted flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt="Header preview"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = "none";
                  }}
                />
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-lg border bg-card p-4 shadow-xs">
                <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <LinkIcon className="size-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate">{url}</div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    External interactive learning documentation resource. Learner platform will embed or link to this reference.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
