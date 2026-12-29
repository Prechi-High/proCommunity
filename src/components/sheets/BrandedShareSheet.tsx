import { useEffect, useState } from "react";
import { Check, Download, Link2, Loader2, Share2, X } from "lucide-react";
import {
  canShareFiles,
  createBrandedImageFile,
  createBrandedVideoFile,
  subscribeToBrandedShare,
  triggerFileDownload,
  type BrandedShareMedia,
  type BrandedShareRequest,
} from "@/lib/brandedShare";

function isVideo(media: BrandedShareMedia) {
  return media.type === "video" || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(media.url);
}

export function BrandedShareSheetHost() {
  const [request, setRequest] = useState<BrandedShareRequest | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");

  useEffect(() => subscribeToBrandedShare((next) => {
    setRequest(next);
    setFiles([]);
    setProgress(0);
    setStatus("");
  }), []);

  useEffect(() => {
    if (!request) return;
    const media = [...new Map((request.media ?? []).filter((item) => item.url && item.type !== "audio").map((item) => [item.url, item])).values()];
    if (!media.length) {
      setPreparing(false);
      setFiles([]);
      return;
    }

    let active = true;
    let complete = 0;
    setPreparing(true);
    setStatus(`Adding the Unmask mark to ${media.length > 1 ? "your media" : "your file"}…`);
    void Promise.all(media.map(async (item, index) => {
      const file = isVideo(item)
        ? await createBrandedVideoFile(item.url, request.url, (pct) => {
            if (active) setProgress(Math.round(((complete + pct / 100) / media.length) * 100));
          })
        : await createBrandedImageFile(item.url, request.url);
      complete += 1;
      if (active) setProgress(Math.round((complete / media.length) * 100));
      if (media.length === 1) return file;
      const ext = isVideo(item) ? "mp4" : "jpg";
      return new File([file], `unmask-${isVideo(item) ? "video" : "image"}-${index + 1}.${ext}`, { type: file.type });
    })).then((prepared) => {
      if (!active) return;
      setFiles(prepared);
      setPreparing(false);
      setStatus("Branded media is ready to share.");
    }).catch((error: unknown) => {
      if (!active) return;
      setPreparing(false);
      setStatus(error instanceof Error ? error.message : "Could not prepare this media for sharing.");
    });
    return () => { active = false; };
  }, [request]);

  useEffect(() => {
    if (!request) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setRequest(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [request]);

  if (!request) return null;

  const close = () => setRequest(null);
  const shareText = request.text?.trim() || request.title;
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText}\n${request.url}`);
      setStatus("Unmask link copied.");
    } catch {
      setStatus(`Copy this link: ${request.url}`);
    }
  };
  const share = () => {
    const base = { title: request.title, text: shareText, url: request.url };
    if (files.length && !canShareFiles(files)) {
      files.forEach(triggerFileDownload);
      void copyLink();
      setStatus("Branded files saved. Attach them to your message with the copied Unmask link.");
      return;
    }
    if (typeof navigator.share !== "function") {
      if (files.length) files.forEach(triggerFileDownload);
      void copyLink();
      return;
    }
    let payload: ShareData = files.length ? { ...base, files } : base;
    if (files.length && typeof navigator.canShare === "function") {
      try {
        if (!navigator.canShare(payload) && navigator.canShare({ files })) {
          payload = { files };
          void navigator.clipboard?.writeText(`${shareText}\n${request.url}`).catch(() => undefined);
        }
      } catch {
        files.forEach(triggerFileDownload);
        void copyLink();
        setStatus("Branded files saved. Attach them to your message with the copied Unmask link.");
        return;
      }
    }
    try {
      void navigator.share(payload).then(() => close()).catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setStatus("Could not open the share target. Save the branded file and attach it directly.");
      });
    } catch {
      files.forEach(triggerFileDownload);
      void copyLink();
      setStatus("Branded files saved. Attach them to your message with the copied Unmask link.");
    }
  };
  const save = () => {
    files.forEach(triggerFileDownload);
    setStatus(files.length > 1 ? "Branded files saved to your device." : "Branded file saved to your device.");
  };
  const media = [...new Map((request.media ?? []).filter((item) => item.url && item.type !== "audio").map((item) => [item.url, item])).values()];
  const first = media[0];

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/60 backdrop-blur-[2px] sm:items-center" onClick={close} role="dialog" aria-modal="true" aria-label="Share branded media">
      <section className="w-full max-w-[480px] rounded-t-[26px] border-t border-white/10 bg-[#1A0610] px-4 pb-[calc(24px+env(safe-area-inset-bottom,0px))] pt-4 text-white shadow-2xl sm:rounded-[26px]" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0"><h2 className="text-[18px] font-bold">Share from Unmask</h2><p className="mt-1 truncate text-[14px] text-white/70">{request.title}</p></div>
          <button type="button" aria-label="Close share sheet" onClick={close} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><X size={20} /></button>
        </div>

        {first ? <div className="relative mt-4 max-h-[34vh] min-h-28 overflow-hidden rounded-2xl bg-black">
          {media.length > 1 ? <div className="grid max-h-[34vh] grid-cols-2 gap-1 overflow-hidden">{media.slice(0, 4).map((item, index) => isVideo(item) ? <video key={`${item.url}-${index}`} src={item.url} muted playsInline className="h-full min-h-24 w-full object-cover" /> : <img key={`${item.url}-${index}`} src={item.url} alt="" className="h-full min-h-24 w-full object-cover" />)}</div> : isVideo(first) ? <video src={first.url} muted playsInline className="max-h-[34vh] w-full object-contain" /> : <img src={first.url} alt="" className="max-h-[34vh] w-full object-contain" />}
          <img src="/assets/brand/combination-white.png" alt="Unmask" className="pointer-events-none absolute left-3 top-3 h-5 w-auto drop-shadow" />
        </div> : <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/5 p-4"><img src="/assets/brand/combination-white.png" alt="Unmask" className="h-6 w-auto" /><p className="text-[14px] text-white/80">Share the Unmask link.</p></div>}

        {preparing ? <div className="mt-4" aria-live="polite"><p className="flex items-center gap-2 text-[14px] text-white/85"><Loader2 size={17} className="animate-spin" />Preparing branded media · {progress}%</p><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15"><div className="h-full bg-[#FF4FA0] transition-[width]" style={{ width: `${progress}%` }} /></div></div> : null}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" disabled={preparing} onClick={share} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#E22C69] px-4 font-bold text-white disabled:opacity-50"><Share2 size={18} />Share</button>
          {files.length ? <button type="button" disabled={preparing} onClick={save} className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 font-semibold disabled:opacity-50"><Download size={18} />Save file{files.length > 1 ? "s" : ""}</button> : <button type="button" onClick={() => void copyLink()} className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 font-semibold"><Link2 size={18} />Copy link</button>}
        </div>
        {files.length && !preparing ? <button type="button" onClick={() => void copyLink()} className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-white/80 hover:bg-white/5"><Check size={16} />Copy Unmask link</button> : null}
        {status ? <p role="status" aria-live="polite" className="mt-2 text-center text-[14px] text-[#FFC7DC]">{status}</p> : null}
      </section>
    </div>
  );
}
