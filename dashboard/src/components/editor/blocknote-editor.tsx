"use client";

import * as React from "react";
import { BlockNoteSchema, defaultStyleSpecs } from "@blocknote/core";
import {
  useCreateBlockNote,
  useBlockNoteEditor,
  useSelectedBlocks,
  createReactStyleSpec,
  FormattingToolbar,
  FormattingToolbarController,
  BlockTypeSelect,
  BasicTextStyleButton,
  TextAlignButton,
  ColorStyleButton,
  NestBlockButton,
  UnnestBlockButton,
  CreateLinkButton,
  FileCaptionButton,
  FileReplaceButton,
} from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/core/fonts/inter.css";
import "@blocknote/mantine/style.css";
import { cn } from "@/lib/utils";

const FontSize = createReactStyleSpec(
  {
    type: "fontSize",
    propSchema: "string",
  },
  {
    render: (props) => (
      <span style={{ fontSize: props.value }} ref={props.contentRef} />
    ),
  }
);

const schema = BlockNoteSchema.create({
  styleSpecs: {
    ...defaultStyleSpecs,
    fontSize: FontSize,
  },
});

const FONT_SIZES = [
  { label: "Default", value: "" },
  { label: "12px", value: "12px" },
  { label: "14px", value: "14px" },
  { label: "16px", value: "16px" },
  { label: "18px", value: "18px" },
  { label: "20px", value: "20px" },
  { label: "24px", value: "24px" },
  { label: "28px", value: "28px" },
  { label: "32px", value: "32px" },
];

function FontSizeSelect() {
  const editor = useBlockNoteEditor(schema);
  const selectedBlocks = useSelectedBlocks(editor);
  const [currentSize, setCurrentSize] = React.useState("");

  React.useEffect(() => {
    const active = editor.getActiveStyles();
    setCurrentSize(typeof active.fontSize === "string" ? active.fontSize : "");
  }, [editor, selectedBlocks]);

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setCurrentSize(val);
    if (!val) {
      editor.removeStyles({ fontSize: currentSize || "16px" });
    } else {
      editor.addStyles({ fontSize: val });
    }
  };

  return (
    <select
      aria-label="Font size"
      title="Font size"
      value={currentSize}
      onChange={handleChange}
      onMouseDown={(e) => e.stopPropagation()}
      className="h-7 rounded border border-border bg-background px-1.5 text-xs font-medium text-foreground outline-none hover:bg-muted cursor-pointer"
    >
      {FONT_SIZES.map((s) => (
        <option key={s.label} value={s.value}>
          {s.label}
        </option>
      ))}
    </select>
  );
}

function CustomFormattingToolbar() {
  return (
    <FormattingToolbar>
      <BlockTypeSelect key="blockTypeSelect" />
      <FontSizeSelect key="fontSizeSelect" />

      <FileCaptionButton key="fileCaptionButton" />
      <FileReplaceButton key="fileReplaceButton" />

      <BasicTextStyleButton basicTextStyle="bold" key="boldStyleButton" />
      <BasicTextStyleButton basicTextStyle="italic" key="italicStyleButton" />
      <BasicTextStyleButton basicTextStyle="underline" key="underlineStyleButton" />
      <BasicTextStyleButton basicTextStyle="strike" key="strikeStyleButton" />
      <BasicTextStyleButton basicTextStyle="code" key="codeStyleButton" />

      <TextAlignButton textAlignment="left" key="textAlignLeftButton" />
      <TextAlignButton textAlignment="center" key="textAlignCenterButton" />
      <TextAlignButton textAlignment="right" key="textAlignRightButton" />

      <ColorStyleButton key="colorStyleButton" />

      <NestBlockButton key="nestBlockButton" />
      <UnnestBlockButton key="unnestBlockButton" />

      <CreateLinkButton key="createLinkButton" />
    </FormattingToolbar>
  );
}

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
    schema,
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
  React.useEffect(() => {
    async function syncContent() {
      if (
        initialContentLoaded &&
        content &&
        editor.document.length === 1 &&
        editor.document[0].content === undefined
      ) {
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
            : "min-h-[200px] rounded-lg border border-input p-4"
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
          ? "min-h-[45vh]"
          : "min-h-[200px] rounded-lg border border-border shadow-xs p-2",
        className
      )}
      data-placeholder={placeholder}
    >
      <BlockNoteView
        editor={editor}
        formattingToolbar={false}
        onChange={async () => {
          if (onChange) {
            const html = await editor.blocksToHTMLLossy(editor.document);
            onChange(html);
          }
        }}
        theme="light"
      >
        <FormattingToolbarController formattingToolbar={CustomFormattingToolbar} />
      </BlockNoteView>
    </div>
  );
}
