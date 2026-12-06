"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Field, FormError, SubmitButton, TextAreaField } from "@/components/auth-form";
import { saveDraftPosting } from "@/lib/admin-posting-actions";
import { todayInSeoul } from "@/lib/date";
import { type PostingInput, postingSchema } from "@/lib/posting-schema";

/**
 * 관리자 · 의뢰의 모집 공고 쓰기 (강사잇다가 써서 기관에 확인 요청).
 * 처음에는 의뢰 내용으로 미리 채운다. [기관에 확인 요청 보내기] → '기관 확인 중' + 담당자 메일.
 * 기관이 [이대로 올려 주세요]를 누르면 채용정보에 자동으로 올라간다.
 */
export default function AdminPostingDraftForm({ requestId, initial, resend }: { requestId: string; initial: PostingInput; resend: boolean }) {
  const [serverError, setServerError] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm<PostingInput>({ resolver: zodResolver(postingSchema), defaultValues: initial });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(undefined);
    // 성공하면 서버가 의뢰 화면으로 다시 보낸다(안내 포함). 돌아온 값이 있으면 실패다.
    const result = await saveDraftPosting(requestId, values);
    if (result) {
      setServerError(result.error);
      throw new Error(result.error);
    }
  });

  return (
    <form onSubmit={(e) => onSubmit(e).catch(() => {})} noValidate className="mt-4 flex flex-col gap-4">
      <Field
        id="draft-title"
        label="공고 제목"
        hint="비회원에게도 보여요. 기관명과 과목을 넣으면 찾기 쉬워요."
        error={errors.title?.message}
        {...register("title")}
      />
      <Field id="draft-deadline" label="지원 마감일" type="date" min={todayInSeoul()} error={errors.deadline?.message} {...register("deadline")} />
      <TextAreaField
        id="draft-description"
        label="공고 내용"
        rows={12}
        hint="의뢰 내용으로 미리 채워 뒀어요. 담당자 연락처·요청 사항 중 공개하면 안 되는 내용은 지워 주세요."
        error={errors.description?.message}
        {...register("description")}
      />
      <TextAreaField
        id="draft-qualifications"
        label="지원 자격 (선택)"
        rows={3}
        hint="한 줄에 하나씩 적으면 목록으로 보여요."
        error={errors.qualifications?.message}
        {...register("qualifications")}
      />
      <Field id="draft-documents" label="제출 서류 (선택)" error={errors.documents?.message} {...register("documents")} />

      <p className="rounded-control bg-brand/8 px-4 py-3 text-[14px] leading-relaxed text-ink">
        보내면 담당자에게 <b>&ldquo;모집 공고를 확인해 주세요&rdquo;</b> 메일이 가요. 담당자가 <b>[이대로 올려 주세요]</b>를 누르면 채용정보에 바로
        올라가고, <b>[고쳐 주세요]</b>를 누르면 메모가 여기에 보여요. 기관명·지역·일정·대상·인원은 의뢰서 내용이 함께 올라가요.
      </p>
      <FormError message={serverError} />
      <SubmitButton pending={isSubmitting || isSubmitSuccessful}>{resend ? "고쳐서 다시 확인 요청 보내기" : "기관에 확인 요청 보내기"}</SubmitButton>
    </form>
  );
}
