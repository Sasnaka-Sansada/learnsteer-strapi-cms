"use client";

import * as React from "react";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/core/fonts/inter.css";
import "@blocknote/mantine/style.css";
import { cn } from "@/lib/utils";

interface BlockNoteEditorProps {
  content?: string;
  onChange?: (html: string) => void;
  placeholder?: string;
  className?: string;
  /** When true, renders a full-page Notion-like editor */
  fullPage?: boolean;
}

export function BlockNoteEditor({
  content = "",
  onChange,
  placeholder = "Start writing...",
  className,
  fullPage = false,
}: BlockNoteEditorProps) {
  const [initialContentLoaded, setInitialContentLoaded] = React.useState(false);

  const editor = useCreateBlockNote({
    uploadFile: async (file: File) => {
      const { uploadFiles } = await import("@/lib/uploads");
      const res = await uploadFiles("imageUploader", {
        files: [file],
      });
      return res[0].url;
    },
  });

  // Load initial HTML content
  React.useEffect(() => {
    async function loadInitialContent() {
      if (content && content.length > 0) {
        try {
          const blocks = await editor.tryParseHTMLToBlocks(content);
          editor.replaceBlocks(editor.document, blocks);
        } catch (error) {
          console.error("Failed to parse initial HTML content", error);
        }
      }
      setInitialContentLoaded(true);
    }
    
    if (!initialContentLoaded) {
      loadInitialContent();
    }
  }, [editor, content, initialContentLoaded]);

  // Synchronize editor content when external content prop changes (e.g. on async data load)
  // We only do this if the editor is completely empty and we haven't typed anything yet,
  // to avoid overwriting user progress.
  React.useEffect(() => {
    async function syncContent() {
      if (initialContentLoaded && content && editor.document.length === 1 && editor.document[0].content === undefined) {
         const blocks = await editor.tryParseHTMLToBlocks(content);
         editor.replaceBlocks(editor.document, blocks);
      }
    }
    syncContent();
  }, [content, editor, initialContentLoaded]);


  if (!initialContentLoaded) {
    return (
      <div
        className={cn(
          "w-full bg-muted/20 animate-pulse text-xs text-muted-foreground",
          fullPage
            ? "min-h-[60vh] p-8"
            : "min-h-[280px] rounded-lg border border-input p-4"
        )}
      >
        Loading LearnSteer Rich Text Engine...
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col w-full",
        fullPage
          ? "min-h-[60vh]"
          : "min-h-[280px] rounded-lg border border-border shadow-xs p-2",
        className
      )}
    >
      <BlockNoteView
        editor={editor}
        onChange={async () => {
          if (onChange) {
            const html = await editor.blocksToHTMLLossy(editor.document);
            onChange(html);
          }
        }}
        theme="light" // You can make this dynamic if your app supports dark mode
      />
    </div>
  );
}
