import { useEffect, useRef } from "react";
import { TAG_THUMB_PX, parseComposeBody, tagDisplayLabel } from "@/services/communityPostRules";
import type { ResolvedTag } from "@/services/communityPostService";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function chipHtml(tag: ResolvedTag, index: number) {
  const label = tag.available === false ? "Unavailable" : tag.label || tagDisplayLabel(tag);
  const thumb = tag.thumbnailUrl
    ? `<img src="${escapeHtml(tag.thumbnailUrl)}" alt="" width="${TAG_THUMB_PX}" height="${TAG_THUMB_PX}" style="width:${TAG_THUMB_PX}px;height:${TAG_THUMB_PX}px;border-radius:8px;object-fit:cover;" />`
    : `<span style="width:${TAG_THUMB_PX}px;height:${TAG_THUMB_PX}px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;background:#EFEAEA;color:#690719;font-size:11px;font-weight:700;">${escapeHtml(tag.type.slice(0, 1).toUpperCase())}</span>`;
  return `<span contenteditable="false" data-tag-index="${index}" data-tag-thumb="inline" style="display:inline-flex;align-items:center;gap:4px;vertical-align:middle;margin:0 2px;min-height:44px;">${thumb}<strong style="color:#690719;font-weight:700;">${escapeHtml(label)}</strong></span>`;
}

export function bodyToEditorHtml(body: string, tags: ResolvedTag[]) {
  return parseComposeBody(body)
    .map((segment) => {
      if (segment.kind === "text") return escapeHtml(segment.value).replace(/\n/g, "<br>");
      const tag = tags[segment.index];
      return tag ? chipHtml(tag, segment.index) : "";
    })
    .join("");
}

export function readEditorBody(root: HTMLElement) {
  let out = "";
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      out += (node.textContent || "").replace(/\u00a0/g, " ");
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    if (el.dataset.tagIndex != null) {
      out += `{{tag:${el.dataset.tagIndex}}}`;
      return;
    }
    if (el.tagName === "BR") {
      out += "\n";
      return;
    }
    el.childNodes.forEach(walk);
    if ((el.tagName === "DIV" || el.tagName === "P") && el !== root) out += "\n";
  };
  root.childNodes.forEach(walk);
  return out.replace(/\n$/, "");
}

export function caretOffset(root: HTMLElement) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return readEditorBody(root).length;
  const range = selection.getRangeAt(0);
  const pre = range.cloneRange();
  pre.selectNodeContents(root);
  pre.setEnd(range.endContainer, range.endOffset);
  const holder = document.createElement("div");
  holder.appendChild(pre.cloneContents());
  return readEditorBody(holder).length;
}

export function ComposeBodyEditor({
  body,
  tags,
  placeholder,
  paintKey,
  onChange,
  onCaret,
  onAtTyped,
}: {
  body: string;
  tags: ResolvedTag[];
  placeholder: string;
  paintKey: string;
  onChange: (body: string, source: "input" | "paste") => void;
  onCaret: (caret: number) => void;
  onAtTyped: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    root.innerHTML = bodyToEditorHtml(body, tags);
    root.focus();
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(root);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
    // Paint only when the parent asks, so typing does not reset the caret.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paintKey]);

  return (
    <div
      ref={ref}
      role="textbox"
      aria-multiline="true"
      aria-placeholder={placeholder}
      contentEditable
      suppressContentEditableWarning
      data-placeholder={placeholder}
      data-empty={body.trim() ? "false" : "true"}
      className="w-full min-h-[140px] bg-transparent text-[18px] leading-7 outline-none whitespace-pre-wrap empty:before:content-[attr(data-placeholder)] data-[empty=true]:before:content-[attr(data-placeholder)] data-[empty=true]:before:text-[#8E8587] data-[empty=true]:before:pointer-events-none"
      onInput={() => {
        const root = ref.current;
        if (!root) return;
        const next = readEditorBody(root);
        onChange(next, "input");
        const caret = caretOffset(root);
        onCaret(caret);
        if (next.slice(0, caret).endsWith("@")) onAtTyped();
      }}
      onPaste={(event) => {
        event.preventDefault();
        const root = ref.current;
        if (!root) return;
        const pasted = event.clipboardData.getData("text/plain");
        const current = readEditorBody(root);
        const caret = caretOffset(root);
        const next = `${current.slice(0, caret)}${pasted}${current.slice(caret)}`;
        onChange(next, "paste");
        onCaret(Math.min(caret + pasted.length, next.length));
      }}
      onKeyUp={() => {
        if (ref.current) onCaret(caretOffset(ref.current));
      }}
      onMouseUp={() => {
        if (ref.current) onCaret(caretOffset(ref.current));
      }}
    />
  );
}
