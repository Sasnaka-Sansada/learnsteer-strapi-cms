"use client";

import * as React from "react";
import { BoldIcon, ItalicIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Escape HTML special chars before converting markdown bold/italic to HTML. */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Convert stored Markdown (**bold**, *italic*, newlines) to safe HTML for WYSIWYG editing. */
function markdownToHtml(md: string, singleLine = false): string {
  if (!md) return "";
  let html = escapeHtml(md);
  // ***bold italic***
  html = html.replace(/\*\*\*([\s\S]+?)\*\*\*/g, "<strong><em>$1</em></strong>");
  // **bold**
  html = html.replace(/\*\*([\s\S]+?)\*\*/g, "<strong>$1</strong>");
  // *italic* (avoid matching inside **)
  html = html.replace(/(?<!\*)\*(?!\*)([\s\S]+?)(?<!\*)\*(?!\*)/g, "<em>$1</em>");
  if (!singleLine) {
    html = html.replace(/\n/g, "<br>");
  }
  return html;
}

/** Serialize contentEditable DOM back to clean Markdown (**bold**, *italic*). */
function domToMarkdown(root: HTMLElement, singleLine = false): string {
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.textContent || "").replace(/\u00a0/g, " ");
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === "br") return singleLine ? " " : "\n";

    let inner = "";
    el.childNodes.forEach((child) => {
      inner += walk(child);
    });

    if (tag === "strong" || tag === "b") {
      if (!inner) return "";
      return `**${inner}**`;
    }
    if (tag === "em" || tag === "i") {
      if (!inner) return "";
      return `*${inner}*`;
    }
    if (tag === "div" || tag === "p") {
      return singleLine ? inner : `\n${inner}`;
    }
    return inner;
  };

  let result = "";
  root.childNodes.forEach((child, idx) => {
    const chunk = walk(child);
    if (idx === 0 && chunk.startsWith("\n") && (child.nodeName === "DIV" || child.nodeName === "P")) {
      result += chunk.slice(1);
    } else {
      result += chunk;
    }
  });

  if (singleLine) {
    return result.replace(/\r?\n/g, " ");
  }
  // Remove single trailing <br> artifact browsers insert in empty/multiline contentEditable
  return result.replace(/\n$/, "");
}

function useRichEditor({
  value,
  onChange,
  singleLine = false,
}: {
  value: string;
  onChange: (next: string) => void;
  singleLine?: boolean;
}) {
  const editorRef = React.useRef<HTMLDivElement>(null);
  const lastEmittedRef = React.useRef<string>(value);
  const [isBold, setIsBold] = React.useState(false);
  const [isItalic, setIsItalic] = React.useState(false);

  // Sync external value changes (e.g., switching quizzes) into the editor DOM
  React.useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastEmittedRef.current || el.innerHTML === "" && value !== "") {
      el.innerHTML = markdownToHtml(value, singleLine);
      lastEmittedRef.current = value;
    }
  }, [value, singleLine]);

  // Set initial HTML on mount
  React.useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    el.innerHTML = markdownToHtml(value, singleLine);
    lastEmittedRef.current = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncFormatState = React.useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const sel = window.getSelection();
    if (!sel || !sel.anchorNode || !el.contains(sel.anchorNode)) {
      setIsBold(false);
      setIsItalic(false);
      return;
    }
    try {
      setIsBold(document.queryCommandState("bold"));
      setIsItalic(document.queryCommandState("italic"));
    } catch {
      // ignore in unsupported environments
    }
  }, []);

  React.useEffect(() => {
    document.addEventListener("selectionchange", syncFormatState);
    return () => document.removeEventListener("selectionchange", syncFormatState);
  }, [syncFormatState]);

  const emitChange = React.useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const md = domToMarkdown(el, singleLine);
    lastEmittedRef.current = md;
    onChange(md);
    syncFormatState();
  }, [onChange, singleLine, syncFormatState]);

  const execFormat = React.useCallback(
    (cmd: "bold" | "italic") => {
      const el = editorRef.current;
      if (!el) return;
      el.focus();
      document.execCommand(cmd, false);
      emitChange();
    },
    [emitChange]
  );

  const handleKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (singleLine && e.key === "Enter") {
        e.preventDefault();
        return;
      }
      if (e.metaKey || e.ctrlKey) {
        const key = e.key.toLowerCase();
        if (key === "b") {
          e.preventDefault();
          execFormat("bold");
        } else if (key === "i") {
          e.preventDefault();
          execFormat("italic");
        }
      }
    },
    [singleLine, execFormat]
  );

  const handlePaste = React.useCallback(
    (e: React.ClipboardEvent<HTMLDivElement>) => {
      e.preventDefault();
      const text = e.clipboardData.getData("text/plain");
      const clean = singleLine ? text.replace(/\r?\n/g, " ") : text;
      document.execCommand("insertText", false, clean);
      emitChange();
    },
    [singleLine, emitChange]
  );

  return {
    editorRef,
    isBold,
    isItalic,
    execFormat,
    emitChange,
    syncFormatState,
    handleKeyDown,
    handlePaste,
  };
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
  const {
    editorRef,
    isBold,
    isItalic,
    execFormat,
    emitChange,
    syncFormatState,
    handleKeyDown,
    handlePaste,
  } = useRichEditor({ value, onChange, singleLine: false });

  const minHeightPx = Math.max(2, rows) * 24 + 16;

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant={isBold ? "default" : "outline"}
          size="sm"
          className="h-6 px-1.5 text-[11px] gap-1"
          title="Bold (Ctrl/Cmd + B)"
          aria-pressed={isBold}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execFormat("bold")}
        >
          <BoldIcon className="size-3" />
          Bold
        </Button>
        <Button
          type="button"
          variant={isItalic ? "default" : "outline"}
          size="sm"
          className="h-6 px-1.5 text-[11px] gap-1"
          title="Italic (Ctrl/Cmd + I)"
          aria-pressed={isItalic}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execFormat("italic")}
        >
          <ItalicIcon className="size-3" />
          Italic
        </Button>
      </div>
      <div className="relative">
        {!value && placeholder && (
          <span className="pointer-events-none absolute left-3 top-2 text-muted-foreground/70 text-xs select-none">
            {placeholder}
          </span>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          onInput={emitChange}
          onKeyUp={syncFormatState}
          onMouseUp={syncFormatState}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          style={{ minHeight: `${minHeightPx}px` }}
          className={cn(
            "w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 whitespace-pre-wrap break-words [&_strong]:font-bold [&_b]:font-bold [&_em]:italic [&_i]:italic",
            className
          )}
        />
      </div>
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
  const {
    editorRef,
    isBold,
    isItalic,
    execFormat,
    emitChange,
    syncFormatState,
    handleKeyDown,
    handlePaste,
  } = useRichEditor({ value, onChange, singleLine: true });

  return (
    <div className="flex items-center gap-1 flex-1 min-w-0">
      <div className="relative flex-1 min-w-0">
        {!value && placeholder && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/70 text-xs select-none truncate max-w-[calc(100%-1.5rem)]">
            {placeholder}
          </span>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="false"
          onInput={emitChange}
          onKeyUp={syncFormatState}
          onMouseUp={syncFormatState}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          className={cn(
            "w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 overflow-x-auto whitespace-nowrap [&_strong]:font-bold [&_b]:font-bold [&_em]:italic [&_i]:italic",
            className
          )}
        />
      </div>
      <Button
        type="button"
        variant={isBold ? "default" : "ghost"}
        size="icon"
        className="size-7 shrink-0"
        title="Bold (Ctrl/Cmd + B)"
        aria-pressed={isBold}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => execFormat("bold")}
      >
        <BoldIcon className="size-3.5" />
      </Button>
      <Button
        type="button"
        variant={isItalic ? "default" : "ghost"}
        size="icon"
        className="size-7 shrink-0"
        title="Italic (Ctrl/Cmd + I)"
        aria-pressed={isItalic}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => execFormat("italic")}
      >
        <ItalicIcon className="size-3.5" />
      </Button>
    </div>
  );
}
