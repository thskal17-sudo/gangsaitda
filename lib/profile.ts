import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

/*
 * 강사 프로필 읽기. 회원은 자기 것만, 관리자는 전부 읽을 수 있다 (supabase/instructor-profiles.sql).
 */

/** 프로필 파일을 두는 저장소 (공개 안 함) */
export const PROFILE_BUCKET = "instructor-profiles";

/** 운영자가 추천 강사마다 올리는 강의계획서 저장소 (공개 안 함, supabase/request-portal.sql) */
export const REQUEST_FILES_BUCKET = "request-files";

export type Profile = {
  memberId: string;
  fields: string[];
  regions: string[];
  method: "form" | "file";
  career: string;
  certificates: string;
  intro: string;
  filePath: string | null;
  fileName: string | null;
  updatedAt: string;
};

type Row = {
  member_id: string;
  fields: string[];
  regions: string[];
  method: "form" | "file";
  career: string | null;
  certificates: string | null;
  intro: string | null;
  file_path: string | null;
  file_name: string | null;
  updated_at: string;
};

function toProfile(row: Row): Profile {
  return {
    memberId: row.member_id,
    fields: Array.isArray(row.fields) ? row.fields : [],
    regions: row.regions,
    method: row.method,
    career: row.career ?? "",
    certificates: row.certificates ?? "",
    intro: row.intro ?? "",
    filePath: row.file_path,
    fileName: row.file_name,
    updatedAt: row.updated_at,
  };
}

/** 내 프로필. 아직 안 냈으면 null */
export async function getMyProfile(memberId: string): Promise<Profile | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("instructor_profiles").select("*").eq("member_id", memberId).maybeSingle();
  if (error) throw new Error(`프로필을 불러오지 못했습니다: ${error.message}`);
  return data ? toProfile(data as Row) : null;
}

/**
 * 그 회원 폴더의 프로필 파일을 모두 지운다 (프로필 삭제). 저장소 규칙상 본인 파일만 지워진다.
 * 운영자가 이 강사의 **추천** 줄에 올려 둔 강의계획서도 함께 지운다 (추천 줄은 프로필을 지우면 데이터베이스가 함께 지운다).
 * 강사가 공고에 직접 지원한 줄과 그 파일은 남는다 (지원은 프로필과 별개).
 * 강의계획서는 강사가 직접 지울 수 없는 저장소라 사이트 서버 열쇠(SUPABASE_SECRET_KEY)로 지운다. 프로필을 지우기 **전에** 불러야 한다.
 */
export async function removeProfileFiles(memberId: string): Promise<void> {
  await removeMemberFiles(memberId, "profile");
}

/**
 * 회원 탈퇴: 프로필 파일 + 추천·지원 줄의 강의계획서·지원 프로필 파일을 모두 지운다 (줄은 데이터베이스가 함께 지운다).
 * 계정을 지우기 **전에** 불러야 한다.
 */
export async function removeAllMemberFiles(memberId: string): Promise<void> {
  await removeMemberFiles(memberId, "all");
}

/**
 * 관리자가 회원을 탈퇴시킬 때: removeAllMemberFiles 와 같지만, 남의 폴더라 프로필 파일도 사이트 서버 열쇠로 지운다.
 * 서버 열쇠(SUPABASE_SECRET_KEY)가 없으면 아무것도 지우지 않는다. 계정을 지우기 **전에** 불러야 한다.
 */
export async function removeAllMemberFilesByAdmin(memberId: string): Promise<void> {
  await removeMemberFiles(memberId, "all", true);
}

async function removeMemberFiles(memberId: string, scope: "profile" | "all", byAdmin = false): Promise<void> {
  const service = createServiceClient();
  // 본인은 자기 폴더를 지울 수 있다 (저장소 규칙). 관리자는 서버 열쇠로 지운다.
  const owner = byAdmin ? service : await createClient();
  if (owner) {
    const { data: files } = await owner.storage.from(PROFILE_BUCKET).list(memberId);
    if (files && files.length > 0) {
      await owner.storage.from(PROFILE_BUCKET).remove(files.map((f) => `${memberId}/${f.name}`));
    }
  }

  if (!service) return;
  let query = service.from("request_matches").select("plan_path, apply_profile_path").eq("member_id", memberId);
  if (scope === "profile") query = query.is("applied_at", null);
  const { data: rows, error } = await query;
  if (error) {
    console.error("[profile] 강의계획서 찾기 실패", error.message);
    return;
  }
  const paths = (rows as { plan_path: string | null; apply_profile_path: string | null }[])
    .flatMap((r) => [r.plan_path, r.apply_profile_path])
    .filter((p): p is string => Boolean(p));
  if (paths.length > 0) await service.storage.from(REQUEST_FILES_BUCKET).remove(paths);
}
