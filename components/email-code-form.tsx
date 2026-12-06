"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Field, FormError, SubmitButton } from "@/components/auth-form";
import { resendEmailCode, verifyEmailCode } from "@/lib/auth-actions";
import { type EmailCodeInput, emailCodeSchema } from "@/lib/auth-schema";

/** [인증번호 다시 받기]를 다시 누를 수 있을 때까지 (초). Supabase 도 같은 메일을 1분에 한 번만 보낸다. */
const RESEND_WAIT = 60;

/**
 * 이메일 인증번호 입력 (가입 직후, 또는 인증을 안 마친 회원이 로그인할 때).
 * 메일로 받은 숫자를 넣으면 인증이 끝나고 그대로 로그인되어 next 로 간다.
 * - sentAlready: 이미 메일을 보낸 상태면 true (가입 직후). false 면 처음부터 [인증번호 받기]를 눌러야 보낸다 (로그인).
 * - onChangeEmail: [이메일 다시 입력] (가입 화면으로 돌아가 이메일을 고친다)
 */
export default function EmailCodeForm({
  email,
  next,
  sentAlready,
  onChangeEmail,
}: {
  email: string;
  next: string;
  sentAlready: boolean;
  onChangeEmail?: () => void;
}) {
  const [sent, setSent] = useState(sentAlready);
  const [serverError, setServerError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [sending, setSending] = useState(false);
  const [wait, setWait] = useState(sentAlready ? RESEND_WAIT : 0);

  // 다시 받기 버튼의 남은 초
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EmailCodeInput>({ resolver: zodResolver(emailCodeSchema), defaultValues: { email, code: "" } });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(undefined);
    setNotice(undefined);
    // 맞으면 서버가 바로 next 주소로 보낸다. 돌아온 값이 있으면 실패다.
    const result = await verifyEmailCode(values, next);
    if (result) setServerError(result.error);
  });

  const send = async () => {
    setServerError(undefined);
    setNotice(undefined);
    setSending(true);
    const result = await resendEmailCode({ email });
    setSending(false);
    if ("error" in result) return setServerError(result.error);
    setSent(true);
    setWait(RESEND_WAIT);
    setNotice("인증번호를 보냈어요. 메일함을 확인해 주세요.");
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-control bg-brand/5 px-4 py-4">
        <p className="text-[17px] font-bold text-ink">이메일 인증</p>
        <p className="mt-1.5 text-[15px] leading-relaxed text-ink">
          <b className="font-semibold break-all">{email}</b>
          {sent ? (
            <>
              (으)로 <b className="font-semibold">숫자 6자리 인증번호</b>를 보냈어요. 메일에 있는 숫자를 아래에 입력해 주세요.
            </>
          ) : (
            <>(으)로 인증번호를 받아 입력하면 바로 로그인돼요.</>
          )}
        </p>
        {sent && <p className="mt-1.5 text-[13px] text-muted">인증번호는 1시간 동안 쓸 수 있어요.</p>}
      </div>

      {sent ? (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <input type="hidden" {...register("email")} />
          <Field
            id="code"
            label="인증번호"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={12}
            placeholder="숫자 6자리"
            autoFocus
            error={errors.code?.message}
            {...register("code")}
          />
          <FormError message={serverError} />
          {notice && (
            <p role="status" className="rounded-control bg-ok/10 px-4 py-3 text-sm font-medium text-ok">
              {notice}
            </p>
          )}
          <SubmitButton pending={isSubmitting}>인증 완료</SubmitButton>
        </form>
      ) : (
        <>
          <FormError message={serverError} />
          <button
            type="button"
            onClick={send}
            disabled={sending}
            className="flex h-14 w-full items-center justify-center rounded-control bg-brand text-[16px] font-semibold text-white transition-colors hover:bg-brand/90 disabled:cursor-wait disabled:opacity-60"
          >
            {sending ? "보내는 중…" : "인증번호 받기"}
          </button>
        </>
      )}

      {sent && (
        <div className="flex flex-col gap-2 text-[14px] text-muted">
          <p>메일이 안 왔나요? 스팸메일함도 확인해 주세요.</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <button
              type="button"
              onClick={send}
              disabled={sending || wait > 0}
              className="font-semibold text-brand underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:text-muted disabled:no-underline"
            >
              {sending ? "보내는 중…" : wait > 0 ? `인증번호 다시 받기 (${wait}초 뒤)` : "인증번호 다시 받기"}
            </button>
            {onChangeEmail && (
              <>
                <span aria-hidden="true" className="h-3 w-px bg-line" />
                <button type="button" onClick={onChangeEmail} className="font-semibold text-muted underline-offset-2 hover:text-ink hover:underline">
                  이메일 다시 입력
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
