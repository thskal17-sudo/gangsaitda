"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

/** 카드 한 바퀴(처음 카드가 다시 처음 자리로 올 때까지) 걸리는 시간 (초). 클수록 천천히 */
const LOOP_SECONDS = 30;
/** 손가락으로 밀거나 ‹ › 를 누른 뒤 다시 흐르기까지 기다리는 시간 (ms) */
const RESUME_DELAY = 1500;
/** 이어 붙이는 카드 묶음 수 (앞뒤로 넉넉해야 ‹ › 로 넘겨도 끝에 닿지 않는다) */
const COPIES = 3;

/**
 * 저절로 천천히 옆으로 흐르는 카드 줄 (홈 '강사잇다 레터'(예전 이름 '강사 경력에 더하는 교육과정'), 홈 첫 화면 인기 키워드).
 * - 카드 묶음을 이어 붙여, 마지막 카드 뒤에 첫 카드가 끊김 없이 다시 나온다 (뒤쪽 묶음은 화면 읽기·탭 이동에서 뺀다).
 * - 마우스를 올리거나, 손가락으로 누르거나, 키보드로 카드에 오면 멈춘다. 휴대폰은 손으로 밀어 넘길 수도 있다.
 * - header 가 있으면 PC 에서 왼쪽에 제목·설명과 ‹ › 버튼, 오른쪽에 카드 줄 (휴대폰은 위에 제목, 아래에 카드 줄).
 * - 화면 밖에 있거나 '동작 줄이기'를 켰으면 흐르지 않는다 (그때는 예전처럼 손으로 밀어 보는 줄, ‹ › 는 그대로 동작).
 * - 서버가 그린 화면에는 카드가 한 번만 있다 (검색 사이트·자바스크립트가 꺼진 브라우저).
 * items: 카드들 (각각 <li> 안에 들어간다). listClassName·itemClassName: 줄과 칸 모양.
 */
export default function AutoScrollRow({
  items,
  listClassName,
  itemClassName,
  header,
}: {
  items: ReactNode[];
  listClassName: string;
  itemClassName: string;
  /** 왼쪽(휴대폰은 위)에 둘 제목·설명. 있으면 ‹ › 버튼도 함께 나온다 */
  header?: ReactNode;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  const [auto, setAuto] = useState(false);
  /** ‹ › 버튼이 부르는 함수 (흐름 상태를 아는 효과 안에서 만든다) */
  const stepRef = useRef<(dir: 1 | -1) => void>(() => {});

  // 처음 그린 뒤: '동작 줄이기'가 아니면 흐르기 시작 (뒤쪽 묶음을 붙인다)
  useEffect(() => {
    if (items.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = requestAnimationFrame(() => setAuto(true));
    return () => cancelAnimationFrame(id);
  }, [items.length]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    /** 카드 한 칸 (카드 폭 + 간격) */
    const stepWidth = () => {
      const a = list.children[0] as HTMLElement | undefined;
      const b = list.children[1] as HTMLElement | undefined;
      return a && b ? b.offsetLeft - a.offsetLeft : list.clientWidth;
    };
    /** 한 묶음의 길이: 둘째 묶음 첫 카드가 첫 묶음 첫 카드보다 얼마나 오른쪽에 있는지 */
    const loopWidth = () => {
      const first = list.children[0] as HTMLElement | undefined;
      const copy = list.children[items.length] as HTMLElement | undefined;
      return auto && first && copy ? copy.offsetLeft - first.offsetLeft : 0;
    };

    let frame = 0;
    let last = 0;
    let pos = list.scrollLeft;
    let hovered = false;
    let touching = false;
    let focused = false;
    let visible = true;
    let resumeAt = 0;

    // ‹ ›: 한 칸씩 부드럽게. 흐르는 중이면 끝에 닿지 않게 먼저 같은 모양의 다른 묶음 자리로 옮겨 둔다
    stepRef.current = (dir) => {
      const width = loopWidth();
      const step = stepWidth();
      if (width > 0) {
        if (dir < 0 && list.scrollLeft < step) list.scrollLeft += width;
        if (dir > 0 && list.scrollLeft >= width) list.scrollLeft -= width;
      }
      resumeAt = performance.now() + RESUME_DELAY + 600;
      list.scrollBy({ left: dir * step, behavior: "smooth" });
    };

    if (!auto) return;

    const tick = (now: number) => {
      const dt = last ? Math.min(now - last, 100) : 0;
      last = now;
      const width = loopWidth();
      const paused = hovered || touching || focused || !visible || now < resumeAt;
      if (paused) {
        pos = list.scrollLeft; // 손으로 민 자리·버튼으로 넘긴 자리에서 다시 시작
      } else if (width > 0 && width * (COPIES - 1) >= list.clientWidth) {
        // 묶음이 화면보다 좁아도(인기 키워드), 뒤에 붙인 묶음들이 화면을 채우면 끊김 없이 흐를 수 있다
        if (pos >= width) pos -= width; // 둘째 묶음 = 첫 묶음이라 티 없이 처음으로
        pos += (width / (LOOP_SECONDS * 1000)) * dt;
        if (pos >= width) pos -= width;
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
    // 손으로 밀어 앞쪽 끝·뒤쪽 끝에 닿으면 같은 모양의 다른 묶음 자리로 옮겨, 손으로도 끝없이 넘길 수 있게
    const onScroll = () => {
      if (!touching) return;
      const width = loopWidth();
      if (width <= 0) return;
      if (list.scrollLeft >= width * (COPIES - 1)) list.scrollLeft -= width;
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

  const row = (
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
        Array.from({ length: COPIES - 1 }, (_, copy) =>
          items.map((item, i) => (
            <li key={`copy-${copy}-${i}`} className={itemClassName} aria-hidden="true" inert>
              {item}
            </li>
          )),
        )}
    </ul>
  );

  if (!header) return row;

  return (
    <div className="md:grid md:grid-cols-[200px_minmax(0,1fr)] md:items-center md:gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
      <div>
        {header}
        {/* ‹ › 는 PC 에서만 (휴대폰은 손으로 밀어 넘긴다) */}
        <div className="mt-5 hidden gap-1.5 md:flex">
          <StepButton label="이전 카드" onClick={() => stepRef.current(-1)}>
            ‹
          </StepButton>
          <StepButton label="다음 카드" onClick={() => stepRef.current(1)}>
            ›
          </StepButton>
        </div>
      </div>
      {row}
    </div>
  );
}

function StepButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-9 items-center justify-center rounded-[10px] border border-line bg-white text-[18px] leading-none text-[#4E5968] transition-colors hover:border-brand/30 hover:text-brand"
    >
      <span aria-hidden="true">{children}</span>
    </button>
  );
}
