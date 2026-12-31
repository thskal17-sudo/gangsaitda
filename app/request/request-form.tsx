"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { type UseFormRegisterReturn, useForm } from "react-hook-form";
import { Field, FormError, SubmitButton, TextAreaField } from "@/components/auth-form";
import PrivacyConsent, { REQUEST_TERMS } from "@/components/privacy-consent";
import { sendRequest } from "@/lib/request-actions";
import { ORG_TYPES, type RequestInput, requestSchema } from "@/lib/request-schema";

const EMPTY: Partial<RequestInput> = {
  orgName: "",
  region: "",
  contactName: "",
  contactPhone: "",
  contactEmail: "",
  subject: "",
  schedule: "",
  target: "",
  headcount: "",
  budget: "",
  message: "",
  website: "",
};

export default function RequestForm() {
  const [serverError, setServerError] = useState<string>();
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RequestInput>({ resolver: zodResolver(requestSchema), defaultValues: EMPTY });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(undefined);
    const result = await sendRequest(values);
    if ("error" in result) {
      setServerError(result.error);
      return;
    }
    reset(EMPTY);
    setSent(true);
    window.scrollTo({ top: 0 });
  });

  if (sent) return <Sent onAgain={() => setSent(false)} />;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FormCard title="의뢰서">
        <Field id="orgName" label="기관명" placeholder="예) ○○초등학교" error={errors.orgName?.message} {...register("orgName")} />
        <Pair>
          <Field id="region" label="지역" placeholder="예) 부산 해운대구" error={errors.region?.message} {...register("region")} />
          <Field
            id="contactName"
            label="담당자 이름"
            placeholder="이름"
            autoComplete="name"
            error={errors.contactName?.message}
            {...register("contactName")}
          />
        </Pair>
        <Pair>
          <Field
            id="contactPhone"
            label="연락처"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="010-0000-0000"
            error={errors.contactPhone?.message}
            {...register("contactPhone")}
          />
          <Field
            id="contactEmail"
            label="이메일"
            type="email"
            autoComplete="email"
            placeholder="example@email.com"
            error={errors.contactEmail?.message}
            {...register("contactEmail")}
          />
        </Pair>
        <Field
          id="subject"
          label="필요한 분야·과목"
          placeholder="예) 방과후 코딩, 노인 미술치료"
          error={errors.subject?.message}
          {...register("subject")}
        />
        <Field
          id="schedule"
          label="희망 일정"
          placeholder="예) 3월~7월, 매주 화요일 오후"
          error={errors.schedule?.message}
          {...register("schedule")}
        />

        <SubHead title="조금 더 알려 주세요" description="강사님을 고를 때 도움이 돼요. 기관 종류만 꼭 골라 주세요." />
        <OrgTypePicker error={errors.orgType?.message} {...register("orgType")} />
        <Pair>
          <Field id="target" label="수업 대상 (선택)" placeholder="예) 초등 3~4학년 20명" error={errors.target?.message} {...register("target")} />
          <Field
            id="headcount"
            label="필요한 강사 수 (선택)"
            inputMode="numeric"
            placeholder="예) 1"
            error={errors.headcount?.message}
            {...register("headcount")}
          />
        </Pair>
        <Field id="budget" label="예산·강사료 (선택)" placeholder="예) 시간당 40,000원" error={errors.budget?.message} {...register("budget")} />
        <TextAreaField
          id="message"
          label="요청 사항 (선택)"
          rows={3}
          placeholder="예) 관련 자격증이 있는 강사를 원합니다."
          error={errors.message?.message}
          {...register("message")}
        />
      </FormCard>

      {/* 사람에게는 안 보이는 칸 (자동 광고 글 막기) */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="website">웹사이트</label>
        <input id="website" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>

      <PrivacyConsent terms={REQUEST_TERMS} error={errors.privacyAgreed?.message} {...register("privacyAgreed")} />
      <FormError message={serverError} />
      <SubmitButton pending={isSubmitting}>의뢰서 보내기</SubmitButton>
    </form>
  );
}

/** 의뢰서·공고를 담는 흰 카드 하나. 제목은 남색. */
export function FormCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-card border border-line bg-white p-5 md:p-7">
      <h2 className="text-[18px] font-bold tracking-tight text-brand">{title}</h2>
      {children}
    </section>
  );
}

/** 카드 안의 작은 묶음 제목 (위에 구분선) */
export function SubHead({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mt-2 border-t border-line pt-6">
      <h3 className="text-[16px] font-bold tracking-tight text-ink">{title}</h3>
      {description && <p className="mt-1 text-[13px] leading-snug text-muted">{description}</p>}
    </div>
  );
}

/** 칸 두 개를 한 줄에 (휴대폰에서는 위아래) */
export function Pair({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

/** 기관 종류 고르기 (동그란 버튼) */
export function OrgTypePicker({ error, ...input }: { error?: string } & UseFormRegisterReturn) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-ink">기관 종류</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {ORG_TYPES.map((type) => (
          <label key={type} className="cursor-pointer">
            <input type="radio" value={type} className="peer sr-only" {...input} />
            <span className="flex h-11 items-center rounded-badge bg-bg px-4 text-[15px] font-medium text-ink transition-colors peer-checked:bg-brand peer-checked:font-semibold peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40">
              {type}
            </span>
          </label>
        ))}
      </div>
      {error && <p className="mt-1.5 text-sm text-warn">{error}</p>}
    </fieldset>
  );
}

function Sent({ onAgain }: { onAgain: () => void }) {
  return (
    <section role="status" className="rounded-card border border-line bg-white p-6 text-center md:p-10">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-badge bg-brand/12 text-brand">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-7 w-7"
          aria-hidden="true"
        >
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </span>
      <h2 className="mt-4 text-[20px] font-bold tracking-tight text-ink">의뢰가 접수되었습니다</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        내용을 확인한 뒤 담당자 연락처로 연락드리겠습니다.
        <br />
        강사잇다가 모집 공고를 써서 확인 요청을 드릴게요. 확인해 주시면 바로 채용정보에 올라가요.
      </p>
      <p className="mt-2 text-[14px] leading-relaxed text-muted">
        적어 주신 이메일로 접수 안내와{" "}
        <Link href="/guide" className="font-semibold text-brand underline-offset-2 hover:underline">
          강사잇다 활용설명서
        </Link>{" "}
        바로가기를 보내 드려요.
      </p>
      <div className="mx-auto mt-6 flex max-w-xs flex-col gap-3">
        <Link
          href="/account/requests"
          className="flex h-14 items-center justify-center rounded-control bg-brand text-[16px] font-semibold text-white transition-colors hover:bg-brand/90"
        >
          내 의뢰 보기
        </Link>
        <button
          type="button"
          onClick={onAgain}
          className="flex h-14 items-center justify-center rounded-control bg-bg text-[16px] font-semibold text-ink transition-colors hover:bg-line"
        >
          의뢰 하나 더 보내기
        </button>
      </div>
    </section>
  );
}
