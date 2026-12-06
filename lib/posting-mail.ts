import { escapeHtml } from "@/lib/mailer";
import { OPERATOR, SITE_URL } from "@/lib/site";

/*
 * 기관 모집 공고를 운영자가 승인·반려했을 때 담당자에게 보내는 안내 메일 문구 (lib/admin-posting-actions.ts).
 * 모양은 가입 인증·비밀번호 찾기 메일(supabase/email-templates)과 같다.
 */

type Info = {
  /** 의뢰서의 담당자 이름 */
  contactName: string;
  orgName: string;
  /** 공고 제목 */
  title: string;
  requestId: string;
};

const BUTTON =
  "display:inline-block;padding:16px 28px;border-radius:14px;background:#173072;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none";

function layout(heading: string, body: string): string {
  return `<div style="max-width:480px;margin:0 auto;padding:32px 24px;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#191F28;word-break:keep-all">
  <p style="margin:0 0 24px;font-size:20px;font-weight:800;color:#173072;line-height:1">
    <img src="${SITE_URL}/logo.png" alt="강사잇다" width="122" height="36" style="display:block;width:122px;height:36px;border:0">
  </p>
  <h1 style="margin:0 0 12px;font-size:22px;font-weight:700">${heading}</h1>
  ${body}
  <hr style="margin:32px 0 16px;border:none;border-top:1px solid #E5E8EB">
  <p style="margin:0;font-size:12px;line-height:1.6;color:#8B95A1">강사잇다 · ${escapeHtml(OPERATOR.name)}<br>이 메일에 답장하시면 운영자에게 전달돼요. 문의: ${escapeHtml(OPERATOR.email)}</p>
</div>`;
}

function titleBox(title: string): string {
  return `<p style="margin:0 0 24px;padding:16px 18px;border-radius:14px;background:#F2F4F6;font-size:16px;font-weight:700;line-height:1.5">${escapeHtml(title)}</p>`;
}

/** 승인: 공고가 채용정보에 올라갔어요 */
export function approvedMail(info: Info, jobId: string) {
  const jobUrl = `${SITE_URL}/jobs/${jobId}`;
  const requestUrl = `${SITE_URL}/account/requests/${info.requestId}`;
  const name = escapeHtml(info.contactName);
  return {
    subject: `[강사잇다] 모집 공고가 올라갔어요 - ${info.title}`.slice(0, 150),
    html: layout(
      "모집 공고가 올라갔어요",
      `<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#6B7684">
    ${name} 님, 안녕하세요. ${escapeHtml(info.orgName)}에서 보내 주신 강사 모집 공고를 확인하고
    강사잇다 <b style="color:#191F28">채용정보</b>에 올렸어요. 이제 강사님들이 공고를 보고 지원할 수 있어요.
  </p>
  ${titleBox(info.title)}
  <a href="${jobUrl}" style="${BUTTON}">올라간 공고 보기</a>
  <p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#6B7684">
    지원한 강사와 진행 상황은 <a href="${requestUrl}" style="color:#173072;font-weight:600">내 의뢰</a>에서 볼 수 있어요.<br>
    모집이 끝나면 내 의뢰 화면에서 [모집 마감]을 눌러 주세요.
  </p>`,
    ),
    text: `${info.contactName} 님, 안녕하세요.\n${info.orgName}에서 보내 주신 강사 모집 공고를 강사잇다 채용정보에 올렸어요.\n\n공고: ${info.title}\n공고 보기: ${jobUrl}\n내 의뢰: ${requestUrl}\n\n모집이 끝나면 내 의뢰 화면에서 [모집 마감]을 눌러 주세요.\n문의: ${OPERATOR.email}`,
  };
}

/** 반려: 고쳐서 다시 내 주세요 (사유 포함) */
export function rejectedMail(info: Info, note: string) {
  const editUrl = `${SITE_URL}/account/requests/${info.requestId}/posting`;
  const name = escapeHtml(info.contactName);
  return {
    subject: `[강사잇다] 모집 공고를 다시 확인해 주세요 - ${info.title}`.slice(0, 150),
    html: layout(
      "모집 공고를 다시 확인해 주세요",
      `<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#6B7684">
    ${name} 님, 안녕하세요. ${escapeHtml(info.orgName)}에서 보내 주신 강사 모집 공고를 검토했는데,
    아래 내용을 고쳐 주시면 바로 올려 드릴게요.
  </p>
  ${titleBox(info.title)}
  <p style="margin:0 0 6px;font-size:14px;font-weight:700">운영자 메모</p>
  <p style="margin:0 0 24px;padding:14px 16px;border-left:3px solid #E76310;background:#FBF9F5;font-size:15px;line-height:1.6;white-space:pre-line">${escapeHtml(note)}</p>
  <a href="${editUrl}" style="${BUTTON}">공고 고쳐서 다시 내기</a>
  <p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#6B7684">로그인한 뒤 고칠 수 있어요. 궁금한 점은 이 메일에 답장해 주세요.</p>`,
    ),
    text: `${info.contactName} 님, 안녕하세요.\n${info.orgName}에서 보내 주신 강사 모집 공고를 검토했는데, 아래 내용을 고쳐 주시면 바로 올려 드릴게요.\n\n공고: ${info.title}\n운영자 메모: ${note}\n\n고쳐서 다시 내기: ${editUrl}\n문의: ${OPERATOR.email}`,
  };
}

/** 의뢰: 강사잇다가 쓴 모집 공고를 기관에 확인 요청 ([이대로 올려 주세요] / [고쳐 주세요]) */
export function draftReadyMail(info: Info, deadline: string) {
  const checkUrl = `${SITE_URL}/account/requests/${info.requestId}`;
  const name = escapeHtml(info.contactName);
  return {
    subject: `[강사잇다] 모집 공고를 확인해 주세요 - ${info.title}`.slice(0, 150),
    html: layout(
      "모집 공고를 확인해 주세요",
      `<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#6B7684">
    ${name} 님, 안녕하세요. ${escapeHtml(info.orgName)}에서 맡겨 주신 의뢰로 강사잇다가 모집 공고를 써 두었어요.
    내용을 보시고 <b style="color:#191F28">[이대로 올려 주세요]</b>를 누르시면 바로 채용정보에 올라가요.
  </p>
  ${titleBox(info.title)}
  <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#6B7684">지원 마감일: <b style="color:#191F28">${escapeHtml(deadline)}</b></p>
  <a href="${checkUrl}" style="${BUTTON}">공고 확인하러 가기</a>
  <p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#6B7684">
    고칠 곳이 있으면 같은 화면에서 [고쳐 주세요]를 누르고 적어 주세요. 강사잇다가 고쳐서 다시 보내 드려요.<br>
    로그인한 뒤 볼 수 있어요. 궁금한 점은 이 메일에 답장해 주세요.
  </p>`,
    ),
    text: `${info.contactName} 님, 안녕하세요.\n${info.orgName}에서 맡겨 주신 의뢰로 강사잇다가 모집 공고를 써 두었어요.\n내용을 보시고 [이대로 올려 주세요]를 누르시면 바로 채용정보에 올라가요.\n\n공고: ${info.title}\n지원 마감일: ${deadline}\n공고 확인하러 가기: ${checkUrl}\n\n고칠 곳이 있으면 [고쳐 주세요]를 누르고 적어 주세요.\n문의: ${OPERATOR.email}`,
  };
}
