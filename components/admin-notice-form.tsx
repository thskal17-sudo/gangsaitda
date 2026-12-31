"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Field, FormError, SubmitButton, TextAreaField } from "@/components/auth-form";
import { createNotice, deleteNotice, prepareNoticeImageUpload, updateNotice } from "@/lib/admin-notice-actions";
import {
  NOTICE_BODY_MAX,
  NOTICE_IMAGE_MAX_BYTES,
  NOTICE_IMAGE_TYPES,
  type NoticeInput,
  noticeImageExtension,
  noticeSchema,
} from "@/lib/notice-schema";

/**
 * 관리자 · 공지 쓰기/고치기 양식. notice 가 있으면 고치기(지우기 버튼도 보임), 없으면 새 공지.
 * 사진은 1장까지 (선택). notice.imageUrl: 지금 사진을 띄울 주소.
 * 저장하면 공지사항 목록(관리자)으로 돌아간다.
 */
export default function AdminNoticeForm({ notice }: { notice?: { id: string; values: NoticeInput; imageUrl?: string } }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string>();
  const [deleting, setDeleting] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>();
  const [fileError, setFileError] = useState<string>();
  const [removeImage, setRemoveImage] = useState(false);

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

  const onPickFile = (picked: File | undefined) => {
    setFileError(undefined);
    setFile(null);
    setPreview(undefined);
    if (!picked) return;
    if (!noticeImageExtension(picked.type)) return setFileError("jpg·png·webp 사진만 올릴 수 있어요.");
    if (picked.size > NOTICE_IMAGE_MAX_BYTES) return setFileError("사진은 5MB 까지 올릴 수 있어요.");
    setFile(picked);
    setRemoveImage(false);
    setPreview(URL.createObjectURL(picked));
  };

  const fail = (message: string): never => {
    setServerError(message);
    throw new Error(message); // 저장 실패는 '성공'으로 치지 않는다 (버튼 다시 누를 수 있게).
  };

  const onSubmit = handleSubmit(async (values) => {
    setServerError(undefined);

    let image: string | undefined = removeImage ? "remove" : undefined;
    if (file) {
      // 1) 올릴 자리 받기 → 2) 브라우저가 저장소에 바로 올리기
      const ticket = await prepareNoticeImageUpload(file.type, file.size);
      if ("error" in ticket) return fail(ticket.error);
      const res = await fetch(ticket.signedUrl, {
        method: "PUT",
        headers: { "content-type": file.type, "x-upsert": "false" },
        body: file,
      }).catch(() => null);
      if (!res?.ok) return fail("사진을 올리지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.");
      image = ticket.path;
    }

    // 3) 저장
    const result = notice ? await updateNotice(notice.id, values, image) : await createNotice(values, image === "remove" ? undefined : image);
    if ("error" in result) return fail(result.error);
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
  const shownImage = preview ?? (removeImage ? undefined : notice?.imageUrl);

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

      <div>
        <label htmlFor="notice-image" className="text-sm font-semibold text-ink">
          사진 (선택, 1장)
        </label>
        {shownImage && (
          <div className="mt-2 overflow-hidden rounded-[14px] border border-black/[0.06] bg-bg">
            {/* 미리보기라 그대로 띄운다 (방금 고른 사진은 아직 저장소에 없으므로) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shownImage} alt="공지 사진 미리보기" className="mx-auto max-h-[360px] w-auto object-contain" />
          </div>
        )}
        <input
          id="notice-image"
          type="file"
          accept={NOTICE_IMAGE_TYPES.join(",")}
          onChange={(e) => onPickFile(e.target.files?.[0])}
          className="mt-2 block w-full rounded-control bg-bg p-3 text-sm text-ink file:mr-3 file:rounded-control file:border-0 file:bg-brand file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white"
        />
        <p className="mt-1.5 text-xs text-muted">jpg·png·webp, 5MB 까지. 공지 글 화면에서 제목 아래, 내용 위에 크게 보여요.</p>
        {fileError && <p className="mt-1.5 text-sm text-warn">{fileError}</p>}
        {notice?.imageUrl && !file && (
          <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              className="size-4 accent-brand"
              checked={removeImage}
              onChange={(e) => setRemoveImage(e.target.checked)}
            />
            사진 빼기 (저장하면 글만 보여요)
          </label>
        )}
      </div>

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
