import { useEffect, useState } from "react";
import { EmptyState } from "@/components/ui/Primitives";
import { CommunityFeedCard } from "@/components/posts/CommunityPostViews";
import { PostTagStack } from "@/components/posts/TagVisuals";
import {
  fetchProductCommunityPosts,
  type CommunityPostRecord,
  type ResolvedTag,
} from "@/services/communityPostService";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function ProductCommunityLists({
  productId,
  kind,
  showAction = true,
}: {
  productId: string;
  kind: "questions" | "experiences" | "all";
  showAction?: boolean;
}) {
  const openAskModal = useUnmaskStore((s) => s.openAskModal);
  const setCreateSheetOpen = useUnmaskStore((s) => s.setCreateSheetOpen);
  const [posts, setPosts] = useState<CommunityPostRecord[]>([]);
  const [routines, setRoutines] = useState<ResolvedTag[]>([]);

  useEffect(() => {
    let active = true;
    void fetchProductCommunityPosts(productId)
      .then((result) => {
        if (!active) return;
        setPosts(result.posts);
        setRoutines(result.routines);
      })
      .catch(() => {
        if (!active) return;
        setPosts([]);
        setRoutines([]);
      });
    return () => {
      active = false;
    };
  }, [productId]);

  const visible = posts.filter((post) => (kind === "all" ? true : kind === "questions" ? post.type === "question" : post.type === "experience"));

  return (
    <div className="space-y-4">
      {visible.length === 0 ? (
        showAction ? (
          <EmptyState
            title={
              kind === "experiences"
                ? "No experiences yet"
                : kind === "questions"
                  ? "No questions asked yet"
                  : "No questions or experiences yet"
            }
            reason="Posts that tag this product appear here, most recent first."
            actionLabel={kind === "experiences" ? "Share Experience" : "Ask a Question"}
            onAction={() => (kind === "experiences" ? setCreateSheetOpen(true) : openAskModal(productId))}
          />
        ) : (
          <div className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-6 text-center space-y-1">
            <h3 className="text-[16px] font-semibold">
              {kind === "experiences" ? "No experiences yet" : "No questions asked yet"}
            </h3>
            <p className="text-[14px] text-[#6B6B6B]">Posts that tag this product appear here, most recent first.</p>
          </div>
        )
      ) : (
        visible.map((post) => <CommunityFeedCard key={post.id} post={post} />)
      )}
      {routines.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-[15px] font-bold">Public routines on these posts</h2>
          <PostTagStack tags={routines} />
        </section>
      ) : null}
    </div>
  );
}
