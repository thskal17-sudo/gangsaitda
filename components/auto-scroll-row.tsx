"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

/** 카드 한 바퀴(처음 카드가 다시 처음 자리로 올 때까지) 걸리는 시간 (초). 클수록 천천히 */
const LOOP_SECONDS = 30;
/** 손가락으로 밀고 뗀 뒤 다시 흐르기까지 기다리는 시간 (ms) */
const RESUME_DELAY = 1500;

/**
 * 저절로 천천히 옆으로 흐르는 카드 줄 (홈 '강사 경력에 더하는 교육과정').
 * - 카드 묶음을 한 번 더 이어 붙여, 마지막 카드 뒤에 첫 카드가 끊김 없이 다시 나온다 (뒤쪽 묶음은 화면 읽기·탭 이동에서 뺀다).
 * - 마우스를 올리거나, 손가락으로 누르거나, 키보드로 카드에 오면 멈춘다. 휴대폰은 손으로 밀어 넘길 수도 있다.
 * - 화면 밖에 있거나 '동작 줄이기'를 켰으면 흐르지 않는다 (그때는 예전처럼 손으로 밀어 보는 줄).
 * - 서버가 그린 화면에는 카드가 한 번만 있다 (검색 사이트·자바스크립트가 꺼진 브라우저).
 * items: 카드들 (각각 <li> 안에 들어간다). listClassName·itemClassName: 줄과 칸 모양.
 */
export default function AutoScrollRow({
  items,
  listClassName,
  itemClassName,
}: {
  items: ReactNode[];
  listClassName: string;
  itemClassName: string;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  const [auto, setAuto] = useState(false);

  // 처음 그린 뒤: '동작 줄이기'가 아니면 흐르기 시작 (뒤쪽 묶음을 붙인다)
  useEffect(() => {
    if (items.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = requestAnimationFrame(() => setAuto(true));
    return () => cancelAnimationFrame(id);
  }, [items.length]);

  useEffect(() => {
    const list = listRef.current;
    if (!auto || !list) return;

    let frame = 0;
    let last = 0;
    let pos = list.scrollLeft;
    let hovered = false;
    let touching = false;
    let focused = false;
    let visible = true;
    let resumeAt = 0;

    /** 한 묶음의 길이: 뒤쪽 묶음 첫 카드가 앞쪽 묶음 첫 카드보다 얼마나 오른쪽에 있는지 (카드 사이 간격 포함) */
    const loopWidth = () => {
      const first = list.children[0] as HTMLElement | undefined;
      const copy = list.children[items.length] as HTMLElement | undefined;
      return first && copy ? copy.offsetLeft - first.offsetLeft : 0;
    };

    const tick = (now: number) => {
      const dt = last ? Math.min(now - last, 100) : 0;
      last = now;
      const width = loopWidth();
      const paused = hovered || touching || focused || !visible || now < resumeAt;
      if (paused) {
        pos = list.scrollLeft; // 손으로 민 자리에서 다시 시작
      } else if (width > 0 && width >= list.clientWidth) {
        pos += (width / (LOOP_SECONDS * 1000)) * dt;
        if (pos >= width) pos -= width; // 뒤쪽 묶음 = 앞쪽 묶음이라 티 없이 처음으로
        list.scrollLeft = pos;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hovered = true;
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hovered = false;
    };
    const onTouchStart = () => {
      touching = true;
    };
    const onTouchEnd = () => {
      touching = false;
      resumeAt = performance.now() + RESUME_DELAY;
    };
    const onFocusIn = () => {
      focused = true;
    };
    const onFocusOut = () => {
      focused = false;
    };
    // 손으로 밀어 앞쪽 끝·뒤쪽 끝에 닿으면 반대쪽 같은 자리로 옮겨, 손으로도 끝없이 넘길 수 있게
    const onScroll = () => {
      const width = loopWidth();
      if (width <= 0 || !(touching || performance.now() < resumeAt)) return;
      if (list.scrollLeft >= width) list.scrollLeft -= width;
      else if (list.scrollLeft <= 0) list.scrollLeft += width;
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });

    list.addEventListener("pointerenter", onEnter);
    list.addEventListener("pointerleave", onLeave);
    list.addEventListener("touchstart", onTouchStart, { passive: true });
    list.addEventListener("touchend", onTouchEnd);
    list.addEventListener("touchcancel", onTouchEnd);
    list.addEventListener("focusin", onFocusIn);
    list.addEventListener("focusout", onFocusOut);
    list.addEventListener("scroll", onScroll, { passive: true });
    observer.observe(list);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      list.removeEventListener("pointerenter", onEnter);
      list.removeEventListener("pointerleave", onLeave);
      list.removeEventListener("touchstart", onTouchStart);
      list.removeEventListener("touchend", onTouchEnd);
      list.removeEventListener("touchcancel", onTouchEnd);
      list.removeEventListener("focusin", onFocusIn);
      list.removeEventListener("focusout", onFocusOut);
      list.removeEventListener("scroll", onScroll);
    };
  }, [auto, items.length]);

  return (
    <ul
      ref={listRef}
      // 흐르는 동안에는 칸에 딱 붙는 기능(snap)과 스크롤 막대를 끈다 (붙는 기능이 천천히 흐르는 것을 막음)
      className={`${listClassName} ${auto ? "snap-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : "snap-x"}`}
    >
      {items.map((item, i) => (
        <li key={i} className={itemClassName}>
          {item}
        </li>
      ))}
      {auto &&
        items.map((item, i) => (
          <li key={`copy-${i}`} className={itemClassName} aria-hidden="true" inert>
            {item}
          </li>
        ))}
    </ul>
  );
}
