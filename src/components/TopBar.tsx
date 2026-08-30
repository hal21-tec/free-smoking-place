"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { demoLabel } from "@/lib/demo";
import { CHECKIN_RADIUS_M, CLAIM_RADIUS_M, POINTS } from "@/lib/points";

type Props = {
  onPost: () => void;
  placeCount: number;
  refreshKey?: number;
};

type MeStats = {
  name: string;
  points: number;
  likesReceived: number;
  placesPosted: number;
};

export function TopBar({ onPost, placeCount, refreshKey = 0 }: Props) {
  const { data: session } = useSession();
  const [stats, setStats] = useState<MeStats | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const load = useCallback(async () => {
    if (!session?.user) {
      setStats(null);
      return;
    }
    try {
      const res = await fetch("/api/me", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.user) return;
      setStats({
        name: data.user.name,
        points: data.user.points,
        likesReceived: data.user.likesReceived ?? 0,
        placesPosted: data.user.placesPosted ?? 0,
      });
    } catch {
      /* keep */
    }
  }, [session?.user]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  useEffect(() => {
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    const t = window.setInterval(() => void load(), 30000);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.clearInterval(t);
    };
  }, [load]);

  const name = stats?.name ?? session?.user?.name ?? "—";
  const points = stats?.points ?? session?.user?.points ?? 0;
  const likes = stats?.likesReceived ?? 0;
  const registered = stats?.placesPosted ?? 0;
  const loggedIn = Boolean(session?.user);

  return (
    <header className="relative z-30 w-full shrink-0 overflow-visible bg-[var(--panel)]">
      <div className="flex w-full flex-col gap-1.5 px-3 py-2 sm:px-3">
        <p className="max-w-full whitespace-normal break-words font-[family-name:var(--font-display)] text-[clamp(1rem,4.2vw,1.4rem)] font-semibold leading-snug tracking-tight text-[var(--ink)]">
          {demoLabel()}
        </p>
        <p className="text-[clamp(0.65rem,2.4vw,0.8rem)] leading-snug text-[var(--muted)]">
          コンビニ、駅構内、商業施設の中はOK　飲食店はNG
        </p>

        <div className="flex max-w-full flex-col gap-1.5">
          <p className="max-w-full whitespace-normal break-words text-[clamp(0.6rem,2.3vw,0.75rem)] leading-relaxed text-[var(--muted)]">
            <span className="inline-block">喫煙所 {placeCount.toLocaleString("ja-JP")}</span>
            {loggedIn ? (
              <>
                <span className="mx-1.5 opacity-40">·</span>
                <span className="inline-block font-medium text-[var(--ink)]">{name}</span>
                <span className="mx-1.5 opacity-40">·</span>
                <span className="inline-block">{points.toLocaleString("ja-JP")}pt</span>
                <span className="mx-1.5 opacity-40">·</span>
                <span className="inline-block">お気に入り {likes.toLocaleString("ja-JP")}</span>
                <span className="mx-1.5 opacity-40">·</span>
                <span className="inline-block">登録済 {registered.toLocaleString("ja-JP")}</span>
              </>
            ) : (
              <>
                <span className="mx-1.5 opacity-40">·</span>
                <span className="inline-block">地図の閲覧のみ（操作はログイン）</span>
              </>
            )}
          </p>
          <div className="flex flex-nowrap gap-1 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {loggedIn ? (
              <Link
                href="/me"
                className="btn-like shrink-0 whitespace-nowrap rounded-md border border-[var(--line)] bg-[var(--panel)] px-2 py-1.5 text-center text-[11px] leading-none text-[var(--ink)] shadow-sm"
              >
                マイページ
              </Link>
            ) : (
              <Link
                href="/login?callbackUrl=%2Fme"
                className="btn-like shrink-0 whitespace-nowrap rounded-md border border-[var(--line)] bg-[var(--panel)] px-2 py-1.5 text-center text-[11px] leading-none text-[var(--ink)] shadow-sm"
              >
                マイページ
              </Link>
            )}
            <Link
              href="/ranking"
              className="btn-like shrink-0 whitespace-nowrap rounded-md border border-[var(--line)] bg-[var(--panel)] px-2 py-1.5 text-center text-[11px] leading-none text-[var(--ink)] shadow-sm"
            >
              ランキング
            </Link>
            <Link
              href={loggedIn ? "/memories" : "/login?callbackUrl=%2Fmemories"}
              className="btn-like shrink-0 whitespace-nowrap rounded-md border border-[var(--line)] bg-[var(--panel)] px-2 py-1.5 text-center text-[11px] leading-none text-[var(--ink)] shadow-sm"
            >
              みんなのメモリー
            </Link>
            <button
              type="button"
              onClick={onPost}
              className="btn-like shrink-0 whitespace-nowrap rounded-md border border-transparent bg-[var(--accent)] px-2 py-1.5 text-center text-[11px] font-medium leading-none text-white shadow-sm"
            >
              現在地を登録
            </button>
            {loggedIn ? (
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/" })}
                className="btn-like shrink-0 whitespace-nowrap rounded-md border border-[var(--line)] bg-[var(--panel)] px-2 py-1.5 text-center text-[11px] leading-none text-[var(--muted)] shadow-sm"
              >
                ログアウト
              </button>
            ) : (
              <Link
                href="/login"
                className="btn-like shrink-0 whitespace-nowrap rounded-md border border-[var(--line)] bg-[var(--panel)] px-2 py-1.5 text-center text-[11px] leading-none text-[var(--ink)] shadow-sm"
              >
                ログイン
              </Link>
            )}
            <button
              type="button"
              onClick={() => setHelpOpen((v) => !v)}
              aria-expanded={helpOpen}
              className="btn-like shrink-0 whitespace-nowrap rounded-md border border-[var(--line)] bg-[var(--panel)] px-2 py-1.5 text-center text-[11px] leading-none text-[var(--ink)] shadow-sm"
            >
              使い方
            </button>
          </div>
          {helpOpen && (
            <div className="rounded-md border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[11px] leading-relaxed text-[var(--ink)]">
              <p className="font-semibold">基本ルール</p>
              <p className="mt-1 text-[var(--muted)]">
                地図の閲覧はログイン不要です。マイページ・みんなのメモリー・チェックイン・喫煙所の登録には
                Google ログインが必要です。
              </p>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-[var(--muted)]">
                <li>
                  <span className="font-medium text-[var(--ink)]">地図の煙</span>
                  …喫煙所の周囲約{CLAIM_RADIUS_M}mが灰色の煙で染まる。色のない場所は未開拓。自分が登録した場所の近くは赤くなる。
                </li>
                <li>
                  <span className="font-medium text-[var(--ink)]">現在地を登録</span>
                  …ログイン後、今いる場所に喫煙所を投稿（+{POINTS.PLACE_POSTED}pt）。投稿した人がオーナーです。未開拓を塗りつぶすほど得をします。
                </li>
                <li>
                  <span className="font-medium text-[var(--ink)]">オーナー特典（重要）</span>
                  …登録した場所に他の人がチェックインやお気に入り登録をすると、オーナーにポイントが入る（CI +{POINTS.CHECKIN_RECEIVED} / お気に入り +{POINTS.LIKE_RECEIVED}）。登録は事務作業ではなく、領域オーナーになる行為です。
                </li>
                <li>
                  <span className="font-medium text-[var(--ink)]">チェックイン</span>
                  …ログイン必須。半径 {CHECKIN_RADIUS_M}m 以内で「ここへチェックイン」。自分は +{POINTS.CHECKIN_SELF}pt、他人の場所ならオーナーにも +{POINTS.CHECKIN_RECEIVED}pt。任意でメモリー写真を残せます（次のCIで消えます）。
                </li>
                <li>
                  <span className="font-medium text-[var(--ink)]">みんなのメモリー</span>
                  …ログイン必須。各地の最新チェックイン写真一覧。不適切な写真は削除できます。
                </li>
                <li>
                  <span className="font-medium text-[var(--ink)]">閉鎖報告</span>
                  …ログイン必須。遠隔でも可。1人目で黄、2人目で赤確定。3人目（報告者以外）が削除できます。
                </li>
              </ul>
              <p className="mt-2 text-[var(--muted)]">
                地図を長押しでも登録できます。ピンをタップすると詳細が開きます。現在地は歩いていると自動で追従します（地図を動かしたら右上の矢印で再開）。
              </p>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
