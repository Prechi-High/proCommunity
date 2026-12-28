import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Image as ImageIcon, RefreshCw, Video, X } from "lucide-react";

type CaptureMode = "photo" | "video";

interface LiveCameraCaptureProps {
  mode: CaptureMode;
  onModeChange: (mode: CaptureMode) => void;
  onCapture: (file: File) => void;
  onClose: () => void;
  onFallback: () => void;
  title?: string;
}

export function LiveCameraCapture({
  mode,
  onModeChange,
  onCapture,
  onClose,
  onFallback,
  title = "Create a Moment",
}: LiveCameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [zoomRange, setZoomRange] = useState({ min: 1, max: 1, step: 0.1 });
  const [nativeZoom, setNativeZoom] = useState(false);
  const mountedRef = useRef(true);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const startCamera = useCallback(async () => {
    stopStream();
    setReady(false);
    setError(null);
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError("Live camera is unavailable here. You can choose a photo or video from your device instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 1080 }, height: { ideal: 1920 } },
        audio: mode === "video",
      });
      streamRef.current = stream;
      const videoTrack = stream.getVideoTracks()[0];
      const capabilities = videoTrack?.getCapabilities?.() as MediaTrackCapabilities & { zoom?: { min: number; max: number; step?: number } };
      const cameraZoom = capabilities?.zoom;
      if (cameraZoom && Number.isFinite(cameraZoom.max) && cameraZoom.max > cameraZoom.min) {
        const min = Math.max(1, cameraZoom.min);
        const max = Math.max(min, Math.min(cameraZoom.max, 5));
        const step = cameraZoom.step && cameraZoom.step > 0 ? cameraZoom.step : 0.1;
        setZoomRange({ min, max, step });
        setZoom(min);
        setNativeZoom(true);
      } else {
        setZoomRange({ min: 1, max: 3, step: 0.1 });
        setZoom(1);
        setNativeZoom(false);
      }
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setReady(true);
    } catch (firstError) {
      if (mode === "video") {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode, width: { ideal: 1080 }, height: { ideal: 1920 } },
          });
          streamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            await videoRef.current.play().catch(() => undefined);
          }
          setReady(true);
          return;
        } catch {
          // Fall through to the friendly permission/error state.
        }
      }
      const name = firstError instanceof DOMException ? firstError.name : "";
      setError(
        name === "NotAllowedError"
          ? "Camera permission was blocked. Allow camera access in your browser settings and try again."
          : name === "NotFoundError"
            ? "No camera was found on this device."
            : "We couldn't start the camera. Please try again or choose media from your device.",
      );
    }
  }, [facingMode, mode, stopStream]);

  useEffect(() => {
    mountedRef.current = true;
    void startCamera();
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      stopStream();
    };
  }, [startCamera, stopStream]);

  const flipCamera = async () => {
    if (recording) return;
    setFacingMode((current) => (current === "user" ? "environment" : "user"));
  };

  const applyZoom = async (value: number) => {
    const next = Math.min(zoomRange.max, Math.max(zoomRange.min, value));
    setZoom(next);
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !nativeZoom) return;
    try {
      await track.applyConstraints({ advanced: [{ zoom: next } as MediaTrackConstraintSet] });
    } catch {
      // Some browsers expose zoom but reject live constraint updates; keep the UI usable.
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !ready) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1080;
    canvas.height = video.videoHeight || 1920;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // When the browser doesn't expose native camera zoom, mirror the preview
    // with a crop so the captured photo matches the adjustable on-screen zoom.
    const effectiveZoom = nativeZoom ? 1 : zoom;
    const sourceWidth = canvas.width / effectiveZoom;
    const sourceHeight = canvas.height / effectiveZoom;
    const sourceX = (canvas.width - sourceWidth) / 2;
    const sourceY = (canvas.height - sourceHeight) / 2;

    if (facingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(
      video,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    canvas.toBlob((blob) => {
      if (!blob) return;
      onCapture(new File([blob], `unmask-moment-${Date.now()}.jpg`, { type: "image/jpeg" }));
    }, "image/jpeg", 0.92);
  };

  const finishRecording = () => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "recording") return;
    recorder.stop();
    setRecording(false);
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
  };

  const toggleRecording = () => {
    if (!ready || !streamRef.current) return;
    if (recording) {
      finishRecording();
      return;
    }
    const types = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
    const mimeType = types.find((type) => MediaRecorder.isTypeSupported(type));
    try {
      const recorder = new MediaRecorder(streamRef.current, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const type = recorder.mimeType || "video/webm";
        const blob = new Blob(chunksRef.current, { type });
        if (!mountedRef.current) return;
        onCapture(new File([blob], `unmask-moment-${Date.now()}.webm`, { type }));
        chunksRef.current = [];
      };
      recorder.start(200);
      startedAtRef.current = Date.now();
      setElapsed(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        if (startedAtRef.current) setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }, 250);
    } catch {
      setError("Video recording isn't supported on this browser. Try taking a photo or choose a video from your device.");
    }
  };

  const formatTime = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;

  return (
    <div className="absolute inset-0 z-[70] bg-black text-white flex flex-col overflow-hidden" role="dialog" aria-modal="true" aria-label="Live camera">
      <div className="absolute inset-0">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`absolute inset-0 w-full h-full object-contain transition-transform duration-150 ${facingMode === "user" ? "scale-x-[-1]" : ""}`}
style={!nativeZoom ? { transform: `${facingMode === "user" ? "scaleX(-1) " : ""}scale(${zoom})` } : undefined}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/85 pointer-events-none" />
      </div>

      <div className="relative z-10 flex items-center justify-between px-4 pt-[max(16px,env(safe-area-inset-top))]">
        <button type="button" onClick={onClose} aria-label="Close camera" className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-md border border-white/15 flex items-center justify-center hover:bg-black/60">
          <X size={19} />
        </button>
        <div className="px-3.5 py-2 rounded-full bg-black/40 backdrop-blur-md border border-white/15 text-[12px] font-semibold">
          {recording ? `Recording · ${formatTime(elapsed)}` : title}
        </div>
        <button type="button" onClick={() => void flipCamera()} disabled={recording} aria-label="Switch camera" className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-md border border-white/15 flex items-center justify-center disabled:opacity-40">
          <RefreshCw size={18} />
        </button>
      </div>

      <div className="relative z-10 mt-auto px-5 pb-[max(24px,env(safe-area-inset-bottom))] space-y-5">
        {error ? (
          <div className="mx-auto max-w-[340px] rounded-2xl bg-black/65 backdrop-blur-xl border border-white/15 p-4 text-center">
            <p className="text-[13px] leading-snug text-white/85">{error}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => void startCamera()} className="flex-1 min-h-10 rounded-full bg-white text-[#1B090C] text-[13px] font-semibold">Retry</button>
              <button type="button" onClick={onFallback} className="flex-1 min-h-10 rounded-full bg-white/10 border border-white/15 text-[13px] font-semibold">Choose from Device</button>
            </div>
          </div>
        ) : null}

        <div className="mx-auto w-full max-w-[280px] rounded-full bg-black/45 backdrop-blur-md border border-white/10 px-3 py-2 flex items-center gap-2">
            <span className="text-[10px] font-semibold text-white/75 min-w-8">{zoom.toFixed(1)}×</span>
            <input
              type="range"
              min={zoomRange.min}
              max={zoomRange.max}
              step={zoomRange.step}
              value={zoom}
              onChange={(event) => void applyZoom(Number(event.target.value))}
              aria-label="Camera zoom"
              className="w-full accent-white"
            />
            <span className="text-[10px] text-white/50">{zoomRange.max.toFixed(1)}×</span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2">
          {(["photo", "video"] as const).map((item) => (
            <button key={item} type="button" onClick={() => !recording && onModeChange(item)} className={`px-4 py-2 rounded-full text-[12px] font-semibold capitalize transition ${mode === item ? "bg-white text-[#1B090C]" : "bg-black/40 text-white/70 border border-white/10"}`}>
              {item === "photo" ? <ImageIcon size={14} className="inline mr-1.5 -mt-0.5" /> : <Video size={14} className="inline mr-1.5 -mt-0.5" />}
              {item}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={mode === "photo" ? capturePhoto : toggleRecording}
            disabled={!ready}
            aria-label={mode === "photo" ? "Take photo" : recording ? "Stop recording" : "Start recording"}
            className="w-[78px] h-[78px] rounded-full border-[5px] border-white/95 flex items-center justify-center disabled:opacity-40 active:scale-95 transition-transform"
          >
            {recording ? <span className="w-7 h-7 rounded-md bg-[#E11D48]" /> : mode === "video" ? <span className="w-14 h-14 rounded-full bg-[#B31D38]" /> : <span className="w-14 h-14 rounded-full bg-white" />}
          </button>
        </div>

        <div className="flex items-center justify-center gap-2 text-[11px] text-white/60">
          <Camera size={13} />
          <span>{ready ? (mode === "video" ? "Tap once to record · tap again to stop" : "Tap to capture") : "Starting camera…"}</span>
        </div>
      </div>
    </div>
  );
}
