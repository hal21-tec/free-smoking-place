"use client";

import { useRef, useState } from "react";
import type { PlaceDto } from "@/lib/places";

type Props = {
  placeId: string;
  placeTitle: string;
  onClose: () => void;
  onSaved: (place: PlaceDto) => void;
};

async function compressToJpeg(file: File, maxEdge = 640, quality = 0.82): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("canvas unavailable");
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality),
  );
  if (!blob) throw new Error("compress failed");
  return blob;
}

export function MemoryCaptureModal({ placeId, placeTitle, onClose, onSaved }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileBlob, setFileBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const onPick = async (file: File | null) => {
    if (!file) return;
    setMsg(null);
    try {
      const compressed = await compressToJpeg(file);
      if (preview) URL.revokeObjectURL(preview);
      setFileBlob(compressed);
      setPreview(URL.createObjectURL(compressed));
    } catch {
      setMsg("画像の読み込みに失敗しました");
    }
  };

  const upload = async () => {
    if (!fileBlob) {
      setMsg("写真を選んでください");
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
      onSaved(data.place);
      onClose();
    } catch {
      setMsg("アップロードに失敗しました");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 p-3 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="memory-capture-title"
        className="w-full max-w-sm rounded-lg bg-[var(--panel)] p-4 shadow-2xl"
      >
        <h2
          id="memory-capture-title"
          className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)]"
        >
          メモリーを残す
        </h2>
        <p className="mt-1 text-xs text-[var(--muted)]">{placeTitle}</p>
        <p className="mt-3 rounded-md border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[11px] leading-relaxed text-[var(--ink)]">
          <span className="font-semibold text-[#b45309]">映り込み注意</span>
          — 顔・他人・看板などは避け、たばこ・ライター・灰皿など喫煙の小物を中心に撮ってください。任意です。スキップ可。
        </p>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => void onPick(e.target.files?.[0] ?? null)}
        />

        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt="プレビュー"
            className="mt-3 max-h-48 w-full rounded-md object-cover"
          />
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="btn-like mt-3 flex h-36 w-full items-center justify-center rounded-md border border-dashed border-[var(--line)] bg-[var(--bg)] text-sm text-[var(--muted)] shadow-sm"
          >
            カメラ / アルバム
          </button>
        )}

        {preview && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="btn-like mt-2 w-full rounded-md border border-[var(--line)] bg-[var(--panel)] py-2 text-xs text-[var(--ink)] shadow-sm"
          >
            撮り直す
          </button>
        )}

        {msg && <p className="mt-2 text-center text-xs text-[#dc2626]">{msg}</p>}

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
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
            {busy ? "送信中…" : "投稿する"}
          </button>
        </div>
      </div>
    </div>
  );
}
