"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminStatus } from "@/lib/admin";
import { MEMBER_TYPES, type MemberType } from "@/lib/auth-schema";
import { getCurrentMember } from "@/lib/member";
import { removeAllMemberFilesByAdmin } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

/*
 * 관리자 · 회원 종류(강사 / 기관) 바꾸기. 가입할 때 잘못 고른 회원이 알려 오면 운영자가 바꾼다.
 * 데이터베이스가 관리자인지 한 번 더 확인한다 (supabase/member-type.sql 의 admin_set_member_type).
 * 실패하면 회원 목록 위쪽에 안내를 띄운다.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function setMemberType(id: string, type: MemberType): Promise<void> {
  if ((await getAdminStatus()) !== "admin" || !UUID.test(id) || !MEMBER_TYPES.includes(type)) {
    redirect("/admin/members?failed=type");
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_member_type", { p_id: id, p_type: type });
  if (error) {
    console.error("[admin] 회원 종류 바꾸기 실패", error.code, error.message);
    redirect("/admin/members?failed=type");
  }
  revalidatePath("/admin/members");
}

/*
 * 관리자 · 회원 탈퇴시키기. 회원이 직접 탈퇴하기 어려워 운영자에게 부탁할 때 쓴다. 되돌릴 수 없다.
 * 회원이 스스로 탈퇴할 때(lib/auth-actions.ts deleteAccount)와 똑같이 지운다:
 *   올린 파일(프로필·강의계획서·지원 파일) → 계정(auth.users). 회원 정보·프로필·관심 공고·지원 줄은 데이터베이스가 함께 지운다.
 * 남의 계정이라 사이트 서버 열쇠(SUPABASE_SECRET_KEY)로 지운다. 관리자 계정과 내 계정은 여기서 지울 수 없다.
 * 결과는 회원 목록 위쪽에 안내로 띄운다 (?deleted=1 / ?failed=delete|admin|self).
 */
export async function deleteMemberByAdmin(id: string): Promise<void> {
  if ((await getAdminStatus()) !== "admin" || !UUID.test(id)) redirect("/admin/members?failed=delete");
  if ((await getCurrentMember())?.id === id) redirect("/admin/members?failed=self");

  const service = createServiceClient();
  if (!service) {
    console.error("[admin] 회원 탈퇴: SUPABASE_SECRET_KEY 가 없음");
    redirect("/admin/members?failed=delete");
  }

  // 관리자 명단에 있는 계정은 지우지 않는다 (운영자 계정을 실수로 지우지 않게)
  const { data: admin, error: adminError } = await service.from("admins").select("user_id").eq("user_id", id).maybeSingle();
  if (adminError) {
    console.error("[admin] 회원 탈퇴: 관리자 명단 확인 실패", adminError.message);
    redirect("/admin/members?failed=delete");
  }
  if (admin) redirect("/admin/members?failed=admin");

  await removeAllMemberFilesByAdmin(id).catch((e) => console.error("[admin] 회원 탈퇴: 파일 삭제 실패", e));

  const { error } = await service.auth.admin.deleteUser(id);
  if (error) {
    console.error("[admin] 회원 탈퇴 실패", error.status, error.message);
    redirect("/admin/members?failed=delete");
  }
  revalidatePath("/admin/members");
  redirect("/admin/members?deleted=1");
}
