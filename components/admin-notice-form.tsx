"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Field, FormError, SubmitButton, TextAreaField } from "@/components/auth-form";
import { createNotice, deleteNotice, updateNotice } from "@/lib/admin-notice-actions";
import { NOTICE_BODY_MAX, type NoticeInput, noticeSchema } from "@/lib/notice-schema";

/**
 * 관리자 · 공지 쓰기/고치기 양식. notice 가 있으면 고치기(지우기 버튼도 보임), 없으면 새 공지.
 * 저장하면 공지사항 목록(관리자)으로 돌아간다.
 */
export default function AdminNoticeForm({ notice }: { notice?: { id: string; values: NoticeInput } }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string>();
  const [deleting, setDeleting] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm<NoticeInput>({
    resolver: zodResolver(noticeSchema),
    defaultValues: notice?.values ?? { title: "", body: "" },
  });
  const bodyLength = useWatch({ control, name: "body" })?.length ?? 0;

  const onSubmit = handleSubmit(async (values) => {
    setServerError(undefined);
    const result = notice ? await updateNotice(notice.id, values) : await createNotice(values);
    if ("error" in result) {
      setServerError(result.error);
      throw new Error(result.error); // 저장 실패는 '성공'으로 치지 않는다 (버튼 다시 누를 수 있게).
    }
    router.push(`/admin/notices?${notice ? "updated" : "created"}=${result.id}`);
  });

  const onDelete = async () => {
    if (!notice) return;
    if (!window.confirm("이 공지를 지울까요? 지우면 되돌릴 수 없어요.")) return;
    setServerError(undefined);
    setDeleting(true);
    const result = await deleteNotice(notice.id);
    if ("error" in result) {
      setDeleting(false);
      return setServerError(result.error);
    }
    router.push("/admin/notices?deleted=1");
  };

  const busy = isSubmitting || isSubmitSuccessful || deleting;

  return (
    <form onSubmit={(e) => onSubmit(e).catch(() => {})} noValidate className="flex flex-col gap-4 rounded-card border border-line bg-white p-5 md:p-6">
      <Field
        id="notice-title"
        label="제목"
        autoComplete="off"
        placeholder="예) 12월 설 연휴 기간 공고 업데이트 안내"
        error={errors.title?.message}
        {...register("title")}
      />
      <TextAreaField
        id="notice-body"
        label="내용"
        rows={14}
        placeholder="적은 그대로(줄바꿈 포함) 보여요. https:// 로 시작하는 주소는 누를 수 있는 링크가 돼요."
        hint={`${bodyLength.toLocaleString()} / ${NOTICE_BODY_MAX.toLocaleString()}자`}
        error={errors.body?.message}
        {...register("body")}
      />

      <FormError message={serverError} />
      <SubmitButton pending={isSubmitting || isSubmitSuccessful}>{notice ? "고친 내용 저장" : "공지 올리기"}</SubmitButton>
      {notice && (
        <button
          type="button"
          onClick={onDelete}
          disabled={busy}
          className="h-12 text-sm font-semibold text-muted underline-offset-2 hover:text-warn hover:underline disabled:opacity-60"
        >
          {deleting ? "지우는 중…" : "이 공지 지우기"}
        </button>
      )}
    </form>
  );
}
