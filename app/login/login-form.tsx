"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Field, FormError, SubmitButton } from "@/components/auth-form";
import EmailCodeForm from "@/components/email-code-form";
import { login } from "@/lib/auth-actions";
import { type LoginInput, loginSchema } from "@/lib/auth-schema";

export default function LoginForm({ next }: { next: string }) {
  const [serverError, setServerError] = useState<string>();
  // 가입은 했지만 이메일 인증을 안 마친 경우: 인증번호 받기 단계로 (그 이메일)
  const [verifyEmail, setVerifyEmail] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(undefined);
    // 성공하면 서버가 바로 next 주소로 보낸다. 돌아온 값이 있으면 실패다.
    const result = await login(values, next);
    if (result && "verify" in result) {
      setVerifyEmail(result.verify);
      return setServerError(result.error);
    }
    if (result) setServerError(result.error);
  });

  if (verifyEmail) {
    return (
      <div className="flex flex-col gap-4">
        <FormError message={serverError} />
        <EmailCodeForm email={verifyEmail} next={next} sentAlready={false} />
        <button
          type="button"
          onClick={() => {
            setVerifyEmail(undefined);
            setServerError(undefined);
          }}
          className="h-11 text-sm font-semibold text-muted hover:text-ink"
        >
          ← 로그인 화면으로
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field
        id="email"
        label="이메일"
        type="email"
        autoComplete="email"
        placeholder="name@example.com"
        error={errors.email?.message}
        {...register("email")}
      />
      <Field
        id="password"
        label="비밀번호"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />

      <FormError message={serverError} />
      <SubmitButton pending={isSubmitting}>로그인</SubmitButton>

      <p className="flex items-center justify-center gap-3 text-sm text-muted">
        <Link href="/find-email" className="hover:text-ink">
          이메일 찾기
        </Link>
        <span aria-hidden="true" className="h-3 w-px bg-line" />
        <Link href="/find-password" className="hover:text-ink">
          비밀번호 찾기
        </Link>
      </p>
    </form>
  );
}
