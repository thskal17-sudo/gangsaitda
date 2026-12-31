"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** 0 에서 목표 숫자까지 올라가는 시간 (ms) */
const DURATION = 1100;

/** 처음엔 빠르게, 끝에선 천천히 */
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/** 서버에서 그릴 때는 useLayoutEffect 대신 useEffect (경고 없이) */
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * 숫자 카운트업: 화면에 보이면 0 → value 로 약 1초 동안 올라간다 (홈 첫 화면의 숫자 세 칸).
 * - 서버가 그린 화면(검색 사이트·자바스크립트가 꺼진 브라우저)에는 처음부터 진짜 숫자가 있다.
 * - '동작 줄이기'(prefers-reduced-motion)를 켠 사람에게는 움직이지 않고 숫자만 보여 준다.
 * - 올라가는 동안 자리가 흔들리지 않게, 보이지 않는 진짜 숫자로 폭을 잡아 두고 그 위에 겹쳐 그린다.
 * suffix: 숫자 뒤에 붙는 글자 (예: "700+" 의 "+")
 */
export default function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [shown, setShown] = useState(value);
  const ref = useRef<HTMLSpanElement>(null);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el || value <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // 화면이 그려지기 전에 0 으로 돌려 두고, 보이기 시작하면 올라간다
    setShown(0);
    let frame = 0;
    const run = () => {
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / DURATION);
        setShown(Math.round(value * easeOutCubic(t)));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        observer.disconnect();
        run();
      }
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);

  const final = `${value.toLocaleString("ko-KR")}${suffix}`;
  return (
    <span ref={ref} className="relative inline-block">
      {/* 화면 읽기 프로그램은 진짜 숫자만 읽는다 */}
      <span className="sr-only">{final}</span>
      {/* 폭 잡기용 (안 보임) */}
      <span aria-hidden="true" className="invisible">
        {final}
      </span>
      <span aria-hidden="true" className="absolute inset-y-0 left-0">
        {shown.toLocaleString("ko-KR")}
        {suffix}
      </span>
    </span>
  );
}
