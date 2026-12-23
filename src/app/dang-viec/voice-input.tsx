"use client";

import { Ico } from "@/components/ico";
import { useEffect, useRef, useState } from "react";

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

/** Ô ghi chú có nút micro: dùng Web Speech API (Chrome Android hỗ trợ tiếng Việt). */
export function VoiceTextarea({
  name,
  placeholder,
  value: controlled,
  onValueChange,
  id,
  "aria-label": ariaLabel,
}: {
  name: string;
  "aria-label"?: string;
  placeholder?: string;
  /** Muốn điều khiển từ ngoài (ví dụ bấm nút thêm chữ) thì truyền value + onValueChange. */
  value?: string;
  onValueChange?: (v: string | ((prev: string) => string)) => void;
  id?: string;
}) {
  const [own, setOwn] = useState("");
  const value = controlled ?? own;
  const setValue = onValueChange ?? setOwn;
  const setRef = useRef(setValue);
  useEffect(() => {
    setRef.current = setValue;
  }, [setValue]);
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    const Ctor = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as
      | (new () => SpeechRecognitionLike)
      | undefined;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = "vi-VN";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (e) => {
      const said = Array.from(e.results)
        .map((r) => r[0].transcript)
        .join(" ");
      setRef.current((v) => (v ? `${v} ${said}` : said));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chỉ biết sau khi chạy trên trình duyệt
    setSupported(true);
  }, []);

  function toggle() {
    const rec = recRef.current;
    if (!rec) return;
    if (listening) rec.stop();
    else {
      rec.start();
      setListening(true);
    }
  }

  return (
    <div className="flex gap-2">
      <textarea
        aria-label={ariaLabel}
        id={id}
        name={name}
        rows={3}
        className="input flex-1"
        placeholder={placeholder}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={500}
      />
      {supported && (
        <button
          type="button"
          onClick={toggle}
          aria-label={listening ? "Dừng nói" : "Nói thay vì gõ"}
          className={`h-14 w-14 shrink-0 rounded-full text-2xl shadow-sm ${
            listening ? "animate-pulse bg-red-600 text-white" : "bg-white"
          }`}
        >
          <Ico e="🎤" />
        </button>
      )}
    </div>
  );
}
