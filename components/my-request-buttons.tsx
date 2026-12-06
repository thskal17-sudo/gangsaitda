"use client";

import { useFormStatus } from "react-dom";
import { useState } from "react";
import { approveDraftPosting, closeMyPosting, requestDraftChange } from "@/lib/my-posting-actions";
import { chooseMatch, requestMore } from "@/lib/my-request-actions";

/*
 * 기관 담당자 · 내 의뢰 화면의 버튼. 누르는 동안에는 한 번 더 눌리지 않게 한다.
 */

/** '이 강사님으로 할게요' / '선택 취소' */
export function ChooseButton({ requestId, matchId, chosen }: { requestId: string; matchId: string; chosen: boolean }) {
  return (
    <form
      action={chooseMatch.bind(null, requestId, matchId, !chosen)}
      onSubmit={(e) => {
        if (chosen && !window.confirm("이 강사님 선택을 취소할까요?")) e.preventDefault();
      }}
    >
      <Submit
        idle={chosen ? "선택 취소" : "이 강사님으로 할게요"}
        className={
          chosen
            ? "h-11 bg-bg px-4 text-[14px] text-muted hover:bg-line hover:text-ink"
            : "h-14 w-full bg-brand px-5 text-[16px] text-white hover:bg-brand/90"
        }
      />
    </form>
  );
}

/** '다른 강사를 원해요' + 한 줄 의견 */
export function MoreForm({ requestId }: { requestId: string }) {
  return (
    <form action={requestMore.bind(null, requestId)} className="mt-3 flex flex-col gap-3">
      <label className="flex flex-col gap-1.5">
        <span className="text-[14px] font-semibold text-ink">
          원하시는 강사님을 알려 주세요 <span className="font-normal text-muted">(선택)</span>
        </span>
        <textarea
          name="note"
          maxLength={300}
          rows={3}
          placeholder="예: 체험형 수업 경험이 있는 분이면 좋겠어요"
          className="w-full resize-y rounded-control border-2 border-transparent bg-bg px-4 py-3 text-[16px] leading-relaxed text-ink outline-none placeholder:text-muted/70 focus:border-brand focus:bg-white"
        />
      </label>
      <Submit idle="다른 강사를 원해요" className="h-14 w-full bg-ink px-5 text-[16px] text-white hover:bg-ink/85" />
    </form>
  );
}

/** 올라간 모집 공고 '모집 마감' (한 번 더 묻는다) */
export function ClosePostingButton({ requestId }: { requestId: string }) {
  return (
    <form
      action={closeMyPosting.bind(null, requestId)}
      onSubmit={(e) => {
        if (!window.confirm("모집을 마감할까요? 공고가 목록에서 내려가고, 다시 올리려면 운영자에게 알려 주셔야 해요.")) e.preventDefault();
      }}
    >
      <Submit idle="모집 마감" className="h-11 bg-bg px-4 text-[14px] text-muted hover:bg-line hover:text-warn" />
    </form>
  );
}

/**
 * 의뢰: 강사잇다가 쓴 공고 확인 — [이대로 올려 주세요] (한 번 더 묻고 바로 게시) / [고쳐 주세요] (메모 적기)
 */
export function DraftConfirmButtons({ requestId }: { requestId: string }) {
  const [changing, setChanging] = useState(false);
  if (changing) {
    return (
      <form action={requestDraftChange.bind(null, requestId)} className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-[14px] font-semibold text-ink">고칠 내용을 적어 주세요</span>
          <textarea
            name="note"
            required
            maxLength={500}
            rows={4}
            autoFocus
            placeholder="예) 마감일을 12월 31일로 바꿔 주세요. 대상은 2학년 전체예요."
            className="w-full resize-y rounded-control border-2 border-transparent bg-bg px-4 py-3 text-[16px] leading-relaxed text-ink outline-none placeholder:text-muted/70 focus:border-brand focus:bg-white"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <Submit idle="고쳐 달라고 보내기" className="h-12 bg-ink px-5 text-[15px] text-white hover:bg-ink/85" />
          <button type="button" onClick={() => setChanging(false)} className="h-12 rounded-control bg-bg px-4 text-[14px] font-semibold text-muted hover:text-ink">
            취소
          </button>
        </div>
      </form>
    );
  }
  return (
    <div className="mt-4 flex flex-col gap-2 md:flex-row">
      <form
        action={approveDraftPosting.bind(null, requestId)}
        onSubmit={(e) => {
          if (!window.confirm("이 공고를 채용정보에 바로 올릴까요? 올라간 뒤에는 고칠 곳을 운영자에게 알려 주셔야 해요.")) e.preventDefault();
        }}
        className="md:flex-1"
      >
        <Submit idle="이대로 올려 주세요" className="h-14 w-full bg-brand px-5 text-[16px] text-white hover:bg-brand/90" />
      </form>
      <button
        type="button"
        onClick={() => setChanging(true)}
        className="h-14 rounded-control bg-bg px-5 text-[16px] font-semibold text-ink transition-colors hover:bg-line md:w-40"
      >
        고쳐 주세요
      </button>
    </div>
  );
}

function Submit({ idle, className }: { idle: string; className: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`flex items-center justify-center rounded-control font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 ${className}`}
    >
      {pending ? "처리 중…" : idle}
    </button>
  );
}
