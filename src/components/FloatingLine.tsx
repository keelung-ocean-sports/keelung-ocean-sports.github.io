"use client";
import { useEffect, useState } from "react";
import { Icon } from "./Icon";

/**
 * 全站唯一的浮動官方 LINE 按鈕（右下角）。
 * 往下捲動後出現；遇到下列情況自動隱藏，避免擋住操作：
 * - 手機選單打開（html[data-menu-open]）
 * - 照片燈箱或其他對話框打開（dialog[open]）
 * - 畫面中有標記 data-float-avoid 的區塊（測驗、勾選清單、自評、頁內 LINE 區塊等）
 * - 正在輸入表單欄位
 */
export function FloatingLine({ url }: { url?: string }) {
  const [scrolled, setScrolled] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const visible = new Set<Element>();
    let typing = false;
    const check = () => {
      const menu = document.documentElement.dataset.menuOpen === "true";
      const dialog = !!document.querySelector("dialog[open]");
      setBlocked(menu || dialog || typing || visible.size > 0);
    };
    const onScroll = () => setScrolled(window.scrollY > 480);
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target));
      check();
    });
    const watch = () => document.querySelectorAll("[data-float-avoid]").forEach((el) => io.observe(el));
    watch();
    const mo = new MutationObserver(() => {
      watch();
      check();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-menu-open"] });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
    const onFocus = (e: FocusEvent) => {
      const t = e.target as HTMLElement | null;
      typing = !!t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
      check();
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onFocus);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onFocus);
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  if (!url) return null;
  const show = scrolled && !blocked;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="加 LINE 收活動通知（官方 LINE，另開新視窗）"
      aria-hidden={!show}
      tabIndex={show ? 0 : -1}
      data-floating-line
      className={`fixed bottom-4 right-4 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-[#06C755] px-4 text-[15px] font-bold text-white shadow-xl shadow-black/20 transition-all duration-300 hover:bg-[#05b14c] focus-visible:outline-offset-4 sm:bottom-6 sm:right-6 sm:h-14 sm:px-5 sm:text-base ${
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
      }`}
    >
      <Icon name="line" className="h-6 w-6" />
      <span>加 LINE 收活動通知</span>
    </a>
  );
}
