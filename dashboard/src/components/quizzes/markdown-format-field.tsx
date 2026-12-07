"use client";

import * as React from "react";
import { BoldIcon, ItalicIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";

function applyMarkdownWrap(
  el: HTMLTextAreaElement | HTMLInputElement | null,
  value: string,
  onChange: (next: string) => void,
  marker: "**" | "*"
) {
  if (!el) {
    onChange(`${value}${marker}text${marker}`);
    return;
  }
  const start = el.selectionStart ?? value.length;
  const end = el.selectionEnd ?? value.length;
  const selected = value.slice(start, end);
  const placeholder = marker === "**" ? "bold text" : "italic text";
  const inner = selected || placeholder;
  const next = `${value.slice(0, start)}${marker}${inner}${marker}${value.slice(end)}`;
  onChange(next);

  requestAnimationFrame(() => {
    el.focus();
    const selStart = start + marker.length;
    const selEnd = selStart + inner.length;
    el.setSelectionRange(selStart, selEnd);
  });
}

function handleFormatKeyDown(
  e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>,
  value: string,
  onChange: (next: string) => void
) {
  if (!(e.metaKey || e.ctrlKey)) return;
  const key = e.key.toLowerCase();
  if (key === "b") {
    e.preventDefault();
    applyMarkdownWrap(e.currentTarget, value, onChange, "**");
  } else if (key === "i") {
    e.preventDefault();
    applyMarkdownWrap(e.currentTarget, value, onChange, "*");
  }
}

interface FormattedTextareaProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  rows?: number;
  className?: string;
}

export function FormattedTextarea({
  value,
  onChange,
  placeholder,
  rows = 2,
  className = "",
}: FormattedTextareaProps) {
  const ref = React.useRef<HTMLTextAreaElement>(null);

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-6 px-1.5 text-[11px] gap-1"
          title="Bold (Ctrl/Cmd + B)"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => applyMarkdownWrap(ref.current, value, onChange, "**")}
        >
          <BoldIcon className="size-3" />
          Bold
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-6 px-1.5 text-[11px] gap-1"
          title="Italic (Ctrl/Cmd + I)"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => applyMarkdownWrap(ref.current, value, onChange, "*")}
        >
          <ItalicIcon className="size-3" />
          Italic
        </Button>
      </div>
      <Textarea
        ref={ref}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => handleFormatKeyDown(e, value, onChange)}
        placeholder={placeholder}
        className={className}
      />
    </div>
  );
}

interface FormattedInputProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  className?: string;
}

export function FormattedInput({
  value,
  onChange,
  placeholder,
  className = "",
}: FormattedInputProps) {
  const ref = React.useRef<HTMLInputElement>(null);

  return (
    <div className="flex items-center gap-1 flex-1 min-w-0">
      <Input
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => handleFormatKeyDown(e, value, onChange)}
        placeholder={placeholder}
        className={className}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
        title="Bold (Ctrl/Cmd + B)"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => applyMarkdownWrap(ref.current, value, onChange, "**")}
      >
        <BoldIcon className="size-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
        title="Italic (Ctrl/Cmd + I)"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => applyMarkdownWrap(ref.current, value, onChange, "*")}
      >
        <ItalicIcon className="size-3.5" />
      </Button>
    </div>
  );
}
