import React, { useEffect, useMemo, useCallback, useRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import { Bold as BoldIcon, Link2 } from "lucide-react";
import { createPortal } from "react-dom";

interface RichTextEditorProps {
  text: string;
  boldRanges: Array<{ start: number; end: number }>;
  linkRanges: Array<{
    start: number;
    end: number;
    url: string;
  }>;
  fontSize: string;
  onUpdate: (
    text: string,
    boldRanges: Array<{ start: number; end: number }>,
    linkRanges: Array<{
      start: number;
      end: number;
      url: string;
    }>,
  ) => void;
  onBlur: () => void;
  autoFocus?: boolean;
}

export function RichTextEditor({
  text,
  boldRanges,
  linkRanges,
  fontSize,
  onUpdate,
  onBlur,
  autoFocus = false,
}: RichTextEditorProps) {
  const [showLinkDialog, setShowLinkDialog] =
    React.useState(false);
  const [linkUrl, setLinkUrl] = React.useState("");
  const [linkDialogPos, setLinkDialogPos] = React.useState({
    x: 0,
    y: 0,
  });

  // Use a ref to store the onUpdate callback to avoid recreating editor
  const onUpdateRef = React.useRef(onUpdate);
  React.useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  // Convert our data format to HTML for Tiptap
  const convertToHtml = useCallback(
    (
      plainText: string,
      bolds: Array<{ start: number; end: number }>,
      links: Array<{ start: number; end: number; url: string }>,
    ) => {
      if (!plainText) return "";

      // Create an array of formatting changes
      const changes: Array<{
        pos: number;
        type:
          | "bold-start"
          | "bold-end"
          | "link-start"
          | "link-end";
        url?: string;
      }> = [];

      bolds.forEach((range) => {
        changes.push({ pos: range.start, type: "bold-start" });
        changes.push({ pos: range.end, type: "bold-end" });
      });

      links.forEach((range) => {
        changes.push({
          pos: range.start,
          type: "link-start",
          url: range.url,
        });
        changes.push({ pos: range.end, type: "link-end" });
      });

      // Sort by position
      changes.sort((a, b) => a.pos - b.pos);

      let html = "";
      let lastPos = 0;
      const openTags: string[] = [];

      changes.forEach((change) => {
        // Add text before this change
        if (change.pos > lastPos) {
          const text = plainText.substring(lastPos, change.pos);
          // Preserve multiple spaces and trailing spaces while allowing word wrap
          html += text
            .replace(/  +/g, match => match.replace(/ /g, "&nbsp;"))
            .replace(/ $/g, "&nbsp;")
            .replace(/\n/g, "<br>");
        }

        // Add formatting tags
        if (change.type === "bold-start") {
          html += "<strong>";
          openTags.push("strong");
        } else if (change.type === "bold-end") {
          html += "</strong>";
          openTags.pop();
        } else if (change.type === "link-start") {
          html += `<a href="${change.url}">`;
          openTags.push("a");
        } else if (change.type === "link-end") {
          html += "</a>";
          openTags.pop();
        }

        lastPos = change.pos;
      });

      // Add remaining text
      if (lastPos < plainText.length) {
        const text = plainText.substring(lastPos);
        // Preserve multiple spaces and trailing spaces while allowing word wrap
        html += text
          .replace(/  +/g, match => match.replace(/ /g, "&nbsp;"))
          .replace(/ $/g, "&nbsp;")
          .replace(/\n/g, "<br>");
      }

      return html || "";
    },
    [],
  );

  // Convert Tiptap HTML back to our format
  const convertFromHtml = useCallback((html: string) => {
    const plainText = html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p><p>/gi, "\n")  // Convert paragraph breaks to newlines
      .replace(/<\/?p>/gi, "")      // Remove remaining p tags
      .replace(/<[^>]*>/g, (match) => {
        // Keep the tag for processing but mark it
        return `|||${match}|||`;
      });

    const bolds: Array<{ start: number; end: number }> = [];
    const links: Array<{
      start: number;
      end: number;
      url: string;
    }> = [];

    let text = "";
    let pos = 0;
    const tagStack: Array<{
      type: "strong" | "a";
      start: number;
      url?: string;
    }> = [];

    // Parse the marked tags
    const parts = plainText.split("|||");

    parts.forEach((part) => {
      if (part.startsWith("<")) {
        // This is a tag
        if (part === "<strong>") {
          tagStack.push({ type: "strong", start: pos });
        } else if (part === "</strong>") {
          const tag = tagStack.findLast(
            (t) => t.type === "strong",
          );
          if (tag) {
            bolds.push({ start: tag.start, end: pos });
            tagStack.splice(tagStack.indexOf(tag), 1);
          }
        } else if (part.startsWith("<a ")) {
          const urlMatch = part.match(/href="([^"]*)"/);
          const url = urlMatch ? urlMatch[1] : "";
          tagStack.push({ type: "a", start: pos, url });
        } else if (part === "</a>") {
          const tag = tagStack.findLast((t) => t.type === "a");
          if (tag) {
            links.push({
              start: tag.start,
              end: pos,
              url: tag.url || "",
            });
            tagStack.splice(tagStack.indexOf(tag), 1);
          }
        }
      } else {
        // This is text content - decode HTML entities
        const decodedPart = part.replace(/&nbsp;/g, " ");
        text += decodedPart;
        pos += decodedPart.length;
      }
    });

    return { text, bolds, links };
  }, []);

  const extensions = useMemo(
    () => [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        codeBlock: false,
        horizontalRule: false,
        listItem: false,
        orderedList: false,
        bulletList: false,
        hardBreak: true, // Enable hard break to allow Enter key for line breaks
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: "text-blue-600 underline",
        },
      }),
    ],
    [],
  );

  const handleUpdate = useCallback(
    ({ editor }: any) => {
      const html = editor.getHTML();
      const {
        text: newText,
        bolds: newBolds,
        links: newLinks,
      } = convertFromHtml(html);
      onUpdateRef.current(newText, newBolds, newLinks);
    },
    [convertFromHtml],
  );

  const editor = useEditor({
    extensions,
    autofocus: autoFocus ? "end" : false,
    onUpdate: handleUpdate,
    editorProps: {
      attributes: {
        class: `prose prose-sm focus:outline-none ${fontSize}`,
        spellcheck: "false",
      },
      handlePaste: (view, event) => {
        // If text is selected and we're pasting a URL, create a link
        const { from, to } = view.state.selection;
        if (from !== to) {
          const pastedText = event.clipboardData?.getData(
            "text/plain",
          );
          if (
            pastedText &&
            (pastedText.startsWith("http://") ||
              pastedText.startsWith("https://"))
          ) {
            event.preventDefault();
            view.dispatch(
              view.state.tr
                .removeMark(from, to, view.state.schema.marks.link)
                .addMark(
                  from,
                  to,
                  view.state.schema.marks.link.create({ href: pastedText }),
                ),
            );
            return true;
          }
        }
        return false;
      },
      handleClick: (view, pos, event) => {
        // Check if clicking on a link
        const link = (event.target as HTMLElement).closest("a");
        if (link) {
          event.preventDefault();
          event.stopPropagation();

          // Show link edit toolbar
          const url = link.getAttribute("href") || "";
          setLinkUrl(url);

          // Position the dialog near the link
          const rect = link.getBoundingClientRect();
          setLinkDialogPos({
            x: rect.left + rect.width / 2,
            y: rect.top - 10,
          });

          setShowLinkDialog(true);

          // Select the link text in the editor
          const linkText = link.textContent || "";
          let currentPos = 0;
          let found = false;

          // Find the position of the link in the document
          view.state.doc.descendants((node, position) => {
            if (found) return false;

            if (node.isText) {
              const text = node.text || "";
              if (
                position <= pos &&
                pos <= position + text.length
              ) {
                // We're in this text node, find the link mark
                const marks = node.marks;
                const linkMark = marks.find(
                  (m) => m.type.name === "link",
                );
                if (linkMark) {
                  // Select from start to end of this text node
                  view.dispatch(
                    view.state.tr.setSelection(
                      view.state.tr.selection.constructor.create(
                        view.state.doc,
                        position,
                        position + text.length,
                      ),
                    ),
                  );
                  found = true;
                  return false;
                }
              }
            }
          });

          return true;
        }
        return false;
      },
    },
  });

  const handleLinkClick = useCallback(() => {
    if (!editor) return;

    const previousUrl = editor.getAttributes("link").href;

    if (previousUrl) {
      setLinkUrl(previousUrl);
    } else {
      setLinkUrl("");
    }

    // Get editor element position for dialog placement
    const editorElement = document.querySelector(".tiptap");
    if (editorElement) {
      const rect = editorElement.getBoundingClientRect();
      setLinkDialogPos({
        x: rect.left + rect.width / 2,
        y: rect.top - 100,
      });
    }

    setShowLinkDialog(true);
  }, [editor]);

  // Update editor content when props change
  useEffect(() => {
    if (!editor) return;

    const newContent = convertToHtml(
      text,
      boldRanges,
      linkRanges,
    );
    const currentContent = editor.getHTML();

    // Only update if content has actually changed to avoid cursor jumping
    if (newContent !== currentContent) {
      editor.commands.setContent(newContent, false);
    }
  }, [text, boldRanges, linkRanges, editor, convertToHtml]);

  useEffect(() => {
    if (!editor) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle if we're inside the tiptap editor
      const target = e.target as HTMLElement;
      if (!target.closest(".tiptap")) return;

      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        e.stopPropagation();
        handleLinkClick();
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "b") {
        e.preventDefault();
        e.stopPropagation();
        editor.chain().focus().toggleBold().run();
      }
    }; window.addEventListener("keydown", handleKeyDown, true); // Use capture phase
    return () =>
      window.removeEventListener(
        "keydown",
        handleKeyDown,
        true,
      );
  }, [editor, handleLinkClick]);

  const handleSaveLink = () => {
    if (!editor) return;

    if (linkUrl) {
      editor.chain().focus().setLink({ href: linkUrl }).run();
    }

    setShowLinkDialog(false);
    setLinkUrl("");
  };

  const handleRemoveLink = () => {
    if (!editor) return;

    editor.chain().focus().unsetLink().run();
    setShowLinkDialog(false);
    setLinkUrl("");
  };

  const handleFollowLink = () => {
    if (linkUrl) {
      window.open(linkUrl, "_blank", "noopener,noreferrer");
    }
    setShowLinkDialog(false);
  };

  if (!editor) {
    return null;
  }

  return (
    <>
      <div className="relative w-full">
        {/* Editor */}
        <EditorContent
          editor={editor}
          onBlur={onBlur}
          className="w-full"
        />
      </div>

      {/* Link dialog */}
      {showLinkDialog &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[9998] bg-transparent"
              onClick={() => setShowLinkDialog(false)}
            />
            <div
              className="fixed bg-white rounded-lg shadow-xl border border-gray-300 p-3 z-[9999]"
              style={{
                left: linkDialogPos.x,
                top: linkDialogPos.y,
                transform: "translateX(-50%)",
                minWidth: "300px",
              }}
            >
              <div className="mb-2 text-sm font-semibold">
                Add Link
              </div>
              <input
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full border border-gray-300 rounded px-2 py-1 mb-2 text-sm"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleSaveLink();
                  } else if (e.key === "Escape") {
                    setShowLinkDialog(false);
                  }
                }}
              />
              <div className="flex gap-2">
                <button
                  onClick={handleSaveLink}
                  className="flex-1 bg-blue-500 text-white rounded px-3 py-1 text-sm hover:bg-blue-600"
                >
                  Save
                </button>
                {linkUrl && (
                  <button
                    onClick={handleFollowLink}
                    className="flex-1 bg-green-500 text-white rounded px-3 py-1 text-sm hover:bg-green-600"
                  >
                    Follow
                  </button>
                )}
                <button
                  onClick={handleRemoveLink}
                  className="flex-1 bg-gray-200 text-gray-700 rounded px-3 py-1 text-sm hover:bg-gray-300"
                >
                  Remove
                </button>
                <button
                  onClick={() => setShowLinkDialog(false)}
                  className="bg-gray-200 text-gray-700 rounded px-3 py-1 text-sm hover:bg-gray-300"
                >
                  Cancel
                </button>
              </div>
            </div>
          </>,
          document.body,
        )}
    </>
  );
}