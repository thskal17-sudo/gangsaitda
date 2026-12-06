import { escapeHtml } from "@/lib/mailer";
import { OPERATOR, SITE_URL } from "@/lib/site";

/*
 * 기관이 강사섭외 의뢰를 보내면 담당자에게 가는 감사·접수 안내 메일 (lib/request-actions.ts).
 * 다음에 무슨 일이 있는지와 강사잇다 활용설명서(/guide)·내 의뢰(/account/requests) 바로가기를 담는다.
 * 모양은 다른 안내 메일(lib/posting-mail.ts)과 같다.
 */

type Info = {
  contactName: string;
  orgName: string;
  subject: string;
  schedule: string;
};

const BUTTON =
  "display:inline-block;padding:16px 28px;border-radius:14px;background:#173072;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none";

/** 다음 순서 (활용설명서 '한눈에 보는 흐름'과 같은 내용을 짧게) */
const NEXT_STEPS = [
  "운영자가 기관을 확인하고, 의뢰에 맞는 강사님을 찾아 추천해요.",
  "추천 강사님의 프로필은 강사잇다 <b>마이페이지 → 내 의뢰</b>에서 볼 수 있어요.",
  "마음에 드는 강사님을 선택하면, 운영자가 일정·강사료를 맞춰 섭외를 확정하고 연락처를 알려 드려요.",
  "공개 모집도 원하시면 내 의뢰에서 <b>모집 공고</b>를 쓸 수 있어요. 운영자가 검토한 뒤 채용정보에 올려요.",
];

export function requestReceivedMail(info: Info) {
  const guideUrl = `${SITE_URL}/guide`;
  const requestsUrl = `${SITE_URL}/account/requests`;
  const row = (label: string, value: string) =>
    `<tr><td style="padding:4px 12px 4px 0;color:#6B7684;white-space:nowrap;vertical-align:top">${label}</td><td style="padding:4px 0;color:#191F28">${escapeHtml(value)}</td></tr>`;

  const html = `<div style="max-width:480px;margin:0 auto;padding:32px 24px;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#191F28;word-break:keep-all">
  <p style="margin:0 0 24px;font-size:20px;font-weight:800;color:#173072;line-height:1">
    <img src="${SITE_URL}/logo.png" alt="강사잇다" width="122" height="36" style="display:block;width:122px;height:36px;border:0">
  </p>
  <h1 style="margin:0 0 12px;font-size:22px;font-weight:700">강사섭외 의뢰를 잘 받았어요</h1>
  <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#6B7684">
    ${escapeHtml(info.contactName)} 님, 강사잇다에 강사섭외를 의뢰해 주셔서 감사합니다.
    빠른 시일 안에 의뢰에 맞는 <b style="color:#191F28">추천 강사 프로필</b>을 확인하실 수 있도록 하겠습니다.
  </p>
  <table style="margin:0 0 24px;width:100%;padding:14px 16px;border-radius:14px;background:#F2F4F6;font-size:14px;line-height:1.5;border-collapse:separate">
    ${row("기관", info.orgName)}
    ${row("분야", info.subject)}
    ${row("일정", info.schedule)}
  </table>
  <p style="margin:0 0 8px;font-size:15px;font-weight:700">앞으로 이렇게 진행돼요</p>
  <ol style="margin:0 0 24px;padding-left:20px;font-size:14px;line-height:1.7;color:#191F28">
    ${NEXT_STEPS.map((s) => `<li style="margin-bottom:4px">${s}</li>`).join("\n    ")}
  </ol>
  <a href="${guideUrl}" style="${BUTTON}">강사잇다 활용설명서 보기</a>
  <p style="margin:16px 0 0;font-size:14px;line-height:1.6">
    <a href="${requestsUrl}" style="color:#173072;font-weight:600">보낸 의뢰와 추천 강사 보기 (내 의뢰) →</a>
  </p>
  <p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#6B7684">
    활용설명서와 내 의뢰는 가입하신 기관 담당자 계정으로 로그인하면 볼 수 있어요.<br>
    급한 일정이나 바뀐 내용은 이 메일에 답장하거나 강사잇다 카카오톡 채널로 알려 주세요.
  </p>
  <hr style="margin:32px 0 16px;border:none;border-top:1px solid #E5E8EB">
  <p style="margin:0;font-size:12px;line-height:1.6;color:#8B95A1">강사잇다 · ${escapeHtml(OPERATOR.name)}<br>이 메일에 답장하시면 운영자에게 전달돼요. 문의: ${escapeHtml(OPERATOR.email)}</p>
</div>`;

  const text = [
    `${info.contactName} 님, 강사잇다에 강사섭외를 의뢰해 주셔서 감사합니다.`,
    "빠른 시일 안에 의뢰에 맞는 추천 강사 프로필을 확인하실 수 있도록 하겠습니다.",
    "",
    `기관: ${info.orgName}`,
    `분야: ${info.subject}`,
    `일정: ${info.schedule}`,
    "",
    "앞으로 이렇게 진행돼요",
    ...NEXT_STEPS.map((s, i) => `${i + 1}. ${s.replace(/<[^>]+>/g, "")}`),
    "",
    `강사잇다 활용설명서: ${guideUrl}`,
    `내 의뢰: ${requestsUrl}`,
    `문의: ${OPERATOR.email}`,
  ].join("\n");

  return { subject: `[강사잇다] 강사섭외 의뢰를 잘 받았어요 - ${info.orgName}`.slice(0, 150), html, text };
}
