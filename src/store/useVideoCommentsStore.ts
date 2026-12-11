import { create } from "zustand";
import type { VideoComment, VideoCommentReply } from "@/types/videoComments";

interface NewCommentInput {
  authorId: string;
  authorName: string;
  text: string;
}

interface VideoCommentsState {
  commentsByVideo: Record<string, VideoComment[]>;
  addComment: (videoId: string, input: NewCommentInput) => void;
  addReply: (
    videoId: string,
    parentCommentId: string,
    input: NewCommentInput,
  ) => void;
  toggleLike: (
    videoId: string,
    commentId: string,
    userId: string,
    parentCommentId?: string,
  ) => void;
}

export function getTotalCommentsCount(comments: VideoComment[]): number {
  return comments.reduce((sum, item) => sum + 1 + item.replies.length, 0);
}

export const useVideoCommentsStore = create<VideoCommentsState>()(
  persist(
    (set) => ({
      commentsByVideo: buildInitialCommentsByVideo(),

      addComment: (videoId, { authorId, authorName, text }) => {
        const clean = text.trim();
        if (!clean || !videoId) return;

        const newComment: VideoComment = {
          id: `vc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          videoId,
          authorId,
          authorName,
          text: clean,
          createdAt: Date.now(),
          likedBy: [],
          replies: [],
        };

        set((state) => {
          const existing = state.commentsByVideo[videoId] ?? [];
          return {
            commentsByVideo: {
              ...state.commentsByVideo,
              [videoId]: [newComment, ...existing],
            },
          };
        });
      },

      addReply: (videoId, parentCommentId, { authorId, authorName, text }) => {
        const clean = text.trim();
        if (!clean || !videoId || !parentCommentId) return;

        set((state) => {
          const existing = state.commentsByVideo[videoId] ?? [];
          const next = existing.map((comment) => {
            if (comment.id !== parentCommentId) return comment;
            const newReply: VideoCommentReply = {
              id: `vcr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              parentId: parentCommentId,
              videoId,
              authorId,
              authorName,
              text: clean,
              createdAt: Date.now(),
              likedBy: [],
            };
            return {
              ...comment,
              replies: [...comment.replies, newReply],
            };
          });

          return {
            commentsByVideo: {
              ...state.commentsByVideo,
              [videoId]: next,
            },
          };
        });
      },

      toggleLike: (videoId, commentId, userId, parentCommentId) => {
        if (!videoId || !commentId || !userId) return;

        set((state) => {
          const existing = state.commentsByVideo[videoId] ?? [];
          const next = existing.map((comment) => {
            if (parentCommentId) {
              if (comment.id !== parentCommentId) return comment;
              return {
                ...comment,
                replies: comment.replies.map((reply) => {
                  if (reply.id !== commentId) return reply;
                  const alreadyLiked = reply.likedBy.includes(userId);
                  return {
                    ...reply,
                    likedBy: alreadyLiked
                      ? reply.likedBy.filter((id) => id !== userId)
                      : [...reply.likedBy, userId],
                  };
                }),
              };
            }

            if (comment.id !== commentId) return comment;
            const alreadyLiked = comment.likedBy.includes(userId);
            return {
              ...comment,
              likedBy: alreadyLiked
                ? comment.likedBy.filter((id) => id !== userId)
                : [...comment.likedBy, userId],
            };
          });

          return {
            commentsByVideo: {
              ...state.commentsByVideo,
              [videoId]: next,
            },
          };
        });
      },
    }),
    {
      name: "unmask_video_comments_clean_v1",
      partialize: (state) => ({
        commentsByVideo: state.commentsByVideo,
      }),
    },
  ),
);
