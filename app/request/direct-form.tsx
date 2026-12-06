"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Field, FormError, SubmitButton, TextAreaField } from "@/components/auth-form";
import PrivacyConsent, { REQUEST_TERMS } from "@/components/privacy-consent";
import { todayInSeoul } from "@/lib/date";
import { createDirectPosting } from "@/lib/request-actions";
import { type DirectPostingInput, ORG_TYPES, directPostingSchema } from "@/lib/request-schema";
import { Section } from "./request-form";

const EMPTY: Partial<DirectPostingInput> = {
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
  title: "",
  deadline: "",
  description: "",
  qualifications: "",
  documents: "",
  website: "",
};

/**
 * 기관 '직접 구인': 의뢰 없이 바로 모집 공고 쓰기 (강사섭외 화면 '직접 모집 공고 올리기').
 * 저장하면 운영자 검토 → 승인되면 채용정보에 게시 → 강사가 강사잇다에서 지원 → '내 의뢰'에서 지원자 확인.
 */
export default function DirectPostingForm() {
  const [serverError, setServerError] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm<DirectPostingInput>({ resolver: zodResolver(directPostingSchema), defaultValues: EMPTY });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(undefined);
    // 성공하면 서버가 바로 그 의뢰 화면으로 보낸다. 돌아온 값이 있으면 실패다.
    const result = await createDirectPosting(values);
    if (result) {
      setServerError(result.error);
      throw new Error(result.error); // 실패는 '성공'으로 치지 않는다 (버튼 다시 누를 수 있게)
    }
  });

  return (
    <form onSubmit={(e) => onSubmit(e).catch(() => {})} noValidate className="flex flex-col gap-4">
      <Section title="모집 공고">
        <Field
          id="title"
          label="공고 제목"
          placeholder="예) 새솔초등학교 방과후 코딩 강사 모집"
          hint="비회원에게도 보여요. 기관명과 과목을 넣으면 찾기 쉬워요."
          error={errors.title?.message}
          {...register("title")}
        />
        <Field id="deadline" label="지원 마감일" type="date" min={todayInSeoul()} error={errors.deadline?.message} {...register("deadline")} />
        <TextAreaField
          id="description"
          label="공고 내용"
          rows={10}
          placeholder={"예) ■ 수업 내용\n스크래치로 게임 만들기\n\n■ 강사료\n시간당 40,000원"}
          hint="강사님이 알아야 할 내용을 자유롭게 적어 주세요. 담당자 연락처는 적지 않아도 돼요."
          error={errors.description?.message}
          {...register("description")}
        />
        <TextAreaField
          id="qualifications"
          label="지원 자격 (선택)"
          rows={3}
          placeholder={"예) 코딩 교육 경력 1년 이상\n관련 자격증 우대"}
          hint="한 줄에 하나씩 적으면 목록으로 보여요."
          error={errors.qualifications?.message}
          {...register("qualifications")}
        />
        <Field id="documents" label="제출 서류 (선택)" placeholder="예) 이력서, 자격증 사본" error={errors.documents?.message} {...register("documents")} />
      </Section>

      <Section title="수업">
        <Field id="subject" label="분야·과목" placeholder="예) 방과후 코딩" error={errors.subject?.message} {...register("subject")} />
        <TextAreaField
          id="schedule"
          label="수업 일정"
          rows={2}
          placeholder="예) 2027.3.~7. 매주 화·목 오후 2시~3시 30분"
          error={errors.schedule?.message}
          {...register("schedule")}
        />
        <Field id="target" label="수업 대상 (선택)" placeholder="예) 초등 3~4학년 20명" error={errors.target?.message} {...register("target")} />
        <Field
          id="headcount"
          label="모집 인원 (선택)"
          inputMode="numeric"
          placeholder="예) 1"
          error={errors.headcount?.message}
          {...register("headcount")}
        />
        <Field id="budget" label="강사료 (선택)" placeholder="예) 시간당 40,000원" error={errors.budget?.message} {...register("budget")} />
      </Section>

      <Section title="기관 정보">
        <Field id="orgName" label="기관명" placeholder="예) 새솔초등학교" error={errors.orgName?.message} {...register("orgName")} />
        <fieldset>
          <legend className="text-sm font-semibold text-ink">기관 종류</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {ORG_TYPES.map((type) => (
              <label key={type} className="cursor-pointer">
                <input type="radio" value={type} className="peer sr-only" {...register("orgType")} />
                <span className="flex h-11 items-center rounded-badge bg-bg px-4 text-[15px] font-medium text-ink transition-colors peer-checked:bg-brand peer-checked:font-semibold peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40">
                  {type}
                </span>
              </label>
            ))}
          </div>
          {errors.orgType && <p className="mt-1.5 text-sm text-warn">{errors.orgType.message}</p>}
        </fieldset>
        <Field id="region" label="지역" placeholder="예) 부산 해운대구" error={errors.region?.message} {...register("region")} />
      </Section>

      <Section title="담당자 (공고에는 나오지 않아요)">
        <Field id="contactName" label="담당자 이름" autoComplete="name" error={errors.contactName?.message} {...register("contactName")} />
        <Field
          id="contactPhone"
          label="연락처"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="010-1234-5678"
          error={errors.contactPhone?.message}
          {...register("contactPhone")}
        />
        <Field
          id="contactEmail"
          label="이메일"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          hint="공고가 승인·반려되면 이 메일로 알려 드려요."
          error={errors.contactEmail?.message}
          {...register("contactEmail")}
        />
      </Section>

      {/* 사람에게는 안 보이는 칸 (자동 광고 글 막기) */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="website">웹사이트</label>
        <input id="website" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>

      <div className="rounded-card bg-brand/8 px-5 py-4 text-[14px] leading-relaxed text-ink">
        <b>올리면 운영자가 확인한 뒤 채용정보에 게시해요.</b> 강사님들은 강사잇다에서 바로 지원하고, 지원한 강사님의 프로필은
        &lsquo;내 의뢰&rsquo;에서 보고 고를 수 있어요. 담당자 이름·연락처·이메일은 공고에 나오지 않아요.
      </div>

      <PrivacyConsent terms={REQUEST_TERMS} error={errors.privacyAgreed?.message} {...register("privacyAgreed")} />
      <FormError message={serverError} />
      <SubmitButton pending={isSubmitting || isSubmitSuccessful}>모집 공고 올리기 (검토 요청)</SubmitButton>
    </form>
  );
}
