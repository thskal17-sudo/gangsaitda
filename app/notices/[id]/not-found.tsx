import NotFoundCard from "@/components/not-found-card";

/** 없는(또는 지워진) 공지 번호로 들어왔을 때 */
export default function NoticeNotFound() {
  return (
    <NotFoundCard
      title="공지를 찾을 수 없어요"
      description="주소가 잘못되었거나 지워진 공지예요."
      primary={{ href: "/notices", label: "공지사항 목록 보기" }}
      secondary={{ href: "/", label: "홈으로" }}
    />
  );
}
