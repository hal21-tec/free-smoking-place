"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PlaceMemoryDto } from "@/lib/places";
import { LoadingDots } from "./LoadingDots";

type Props = {
  placeId: string;
  placeTitle: string;
  onClose: () => void;
  onSaved: (memory: PlaceMemoryDto) => void;
};

/** Keep overlay inside the visible viewport (same approach as PostPlaceModal). */
function useVisualViewportBox() {
  const [box, setBox] = useState({ top: 0, height: 0 });

  useEffect(() => {
    const sync = () => {
      const vv = window.visualViewport;
      if (!vv) {
        setBox({ top: 0, height: window.innerHeight });
        return;
      }
      setBox({ top: vv.offsetTop, height: vv.height });
    };
    sync();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", sync);
    vv?.addEventListener("scroll", sync);
    window.addEventListener("resize", sync);
    return () => {
      vv?.removeEventListener("resize", sync);
      vv?.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);

  return box;
}

/** Center-crop to square JPEG (max edge). */
async function frameToSquareJpeg(
  source: CanvasImageSource,
  sw: number,
  sh: number,
  maxEdge = 480,
  quality = 0.72,
): Promise<Blob> {
  const side = Math.min(sw, sh);
  const sx = Math.max(0, Math.floor((sw - side) / 2));
  const sy = Math.max(0, Math.floor((sh - side) / 2));
  const out = Math.min(maxEdge, side);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.drawImage(source, sx, sy, side, side, 0, 0, out, out);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality),
  );
  if (!blob) throw new Error("compress failed");
  return blob;
}

export function MemoryCaptureModal({ placeId, placeTitle, onClose, onSaved }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileBlob, setFileBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(true);
  const [cameraOk, setCameraOk] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const viewport = useVisualViewportBox();

  const attachStream = async (stream: MediaStream) => {
    streamRef.current = stream;
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    await video.play().catch(() => null);
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOk(false);
  };

  const startCamera = async () => {
    setCameraBusy(true);
    setCameraOk(false);
    setMsg(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMsg("この端末ではカメラを使えません");
        return;
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
      });
      streamRef.current = stream;
      // Wait a frame so <video> is mounted after leaving preview
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      await attachStream(stream);
      setCameraOk(true);
    } catch {
      setMsg("カメラの許可が必要です");
      setCameraOk(false);
    } finally {
      setCameraBusy(false);
    }
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    void startCamera();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- start once after portal mount
  }, [mounted]);

  const snap = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth < 2) {
      setMsg("カメラの準備ができていません");
      return;
    }
    setMsg(null);
    try {
      const blob = await frameToSquareJpeg(video, video.videoWidth, video.videoHeight);
      if (preview) URL.revokeObjectURL(preview);
      setFileBlob(blob);
      setPreview(URL.createObjectURL(blob));
      stopCamera();
    } catch {
      setMsg("撮影に失敗しました");
    }
  };

  const retake = async () => {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setFileBlob(null);
    await startCamera();
  };

  const upload = async () => {
    if (!fileBlob) {
      setMsg("先に撮影してください");
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const form = new FormData();
      form.append("file", fileBlob, "memory.jpg");
      const res = await fetch(`/api/places/${placeId}/memory`, {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error ?? "アップロードに失敗しました");
        return;
      }
      if (!data.memory) {
        setMsg("保存結果を取得できませんでした");
        return;
      }
      stopCamera();
      onSaved(data.memory as PlaceMemoryDto);
      onClose();
    } catch {
      setMsg("アップロードに失敗しました");
    } finally {
      setBusy(false);
    }
  };

  const handleClose = () => {
    stopCamera();
    if (preview) URL.revokeObjectURL(preview);
    onClose();
  };

  const height = viewport.height > 0 ? viewport.height : undefined;

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed left-0 right-0 z-[90] flex justify-center overflow-y-auto bg-black/45 px-3 py-3"
      style={{
        top: viewport.top,
        height: height ?? "100dvh",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="memory-capture-title"
        className="my-auto flex w-full max-w-sm flex-col overflow-hidden rounded-lg bg-[var(--panel)] p-4 shadow-2xl"
        style={{ maxHeight: height ? Math.max(220, height - 24) : "90dvh" }}
      >
        <div className="mb-2 flex shrink-0 items-start justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="memory-capture-title"
              className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]"
            >
              メモリーを残す
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">{placeTitle}</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="btn-like flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[var(--line)] bg-[var(--panel)] text-lg text-[var(--ink)] shadow-sm"
            aria-label="閉じる"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
          <div className="rounded-md border border-[var(--line)] bg-[var(--bg)] px-3 py-2">
            <p className="text-[11px] leading-relaxed text-[var(--ink)]">
              <span className="font-semibold text-[#b45309]">映り込み注意</span>
              — 顔・他人・看板などは避けてください。任意・スキップ可。
            </p>
            <div className="mt-2 flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/memory-guide.png"
                alt="撮影例：たばこ・灰皿、たばこの箱"
                className="h-14 w-auto max-w-[55%] shrink-0 rounded border border-[var(--line)] bg-white object-contain px-1"
              />
              <p className="min-w-0 text-[11px] leading-snug text-[var(--muted)]">
                <span className="font-medium text-[var(--ink)]">こんな写真でOK</span>
                <br />
                たばこ・ライター・灰皿・箱など、喫煙の小物を中心に。
              </p>
            </div>
          </div>

          <div className="mx-auto w-full max-w-[min(100%,320px)] overflow-hidden rounded-md bg-black">
            <div className="relative aspect-square w-full">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`absolute inset-0 h-full w-full object-cover ${preview ? "hidden" : ""}`}
              />
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={preview}
                  alt="プレビュー"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : null}
            </div>
          </div>

          {cameraBusy && !preview ? (
            <p className="text-center text-[11px] text-[var(--muted)]">
              <LoadingDots label="カメラ起動中" />
            </p>
          ) : null}

          {!preview ? (
            <button
              type="button"
              disabled={cameraBusy || !cameraOk}
              onClick={() => void snap()}
              className="btn-like w-full rounded-md border border-transparent bg-[var(--accent)] py-3 text-sm font-semibold text-white shadow-sm disabled:opacity-50"
            >
              シャッター
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void retake()}
              className="btn-like w-full rounded-md border border-[var(--line)] bg-[var(--panel)] py-2.5 text-sm text-[var(--ink)] shadow-sm"
            >
              撮り直す
            </button>
          )}

          {msg && <p className="text-center text-xs text-[#dc2626]">{msg}</p>}
        </div>

        <div className="mt-3 grid shrink-0 grid-cols-2 gap-2 border-t border-black/5 pt-3">
          <button
            type="button"
            disabled={busy}
            onClick={handleClose}
            className="btn-like min-h-11 rounded-md border border-[var(--line)] bg-[var(--panel)] text-sm shadow-sm"
          >
            スキップ
          </button>
          <button
            type="button"
            disabled={busy || !fileBlob}
            aria-busy={busy}
            onClick={() => void upload()}
            className="btn-like min-h-11 rounded-md border border-transparent bg-[var(--accent)] text-sm font-semibold text-white shadow-sm disabled:opacity-50"
          >
            {busy ? <LoadingDots label="送信中" /> : "投稿する"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

