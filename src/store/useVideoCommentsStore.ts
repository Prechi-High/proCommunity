import { create } from "zustand";
import { persist } from "zustand/middleware";
import { PREVIEW_MOMENTS } from "@/data/runtimeData";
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

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

function parseRelativeTimeOffsetMs(label: string): number {
  const clean = label.trim().toLowerCase();
  const match = clean.match(/^(\d+)\s*(m|h|d|w)/);
  if (!match) return 15 * MINUTE_MS;
  const num = Number(match[1]);
  const unit = match[2];
  if (unit === "m") return num * MINUTE_MS;
  if (unit === "h") return num * HOUR_MS;
  if (unit === "d") return num * DAY_MS;
  if (unit === "w") return num * 7 * DAY_MS;
  return 15 * MINUTE_MS;
}

function buildInitialCommentsByVideo(): Record<string, VideoComment[]> {
  const now = Date.now();
  const seeded: Record<string, VideoComment[]> = {};

  for (const moment of PREVIEW_MOMENTS) {
    const comments: VideoComment[] = moment.thread.map((item, idx) => {
      const createdAt = now - parseRelativeTimeOffsetMs(item.createdAt);
      const commentId = `vc-${moment.id}-${item.id}`;
      const baseLikes =
        idx === 0
          ? ["creator-maya", "creator-tiana", "creator-zuri"]
          : ["creator-ada"];

      const replies: VideoCommentReply[] =
        moment.id === "m-maya-reset" && idx === 0
          ? [
              {
                id: `vcr-${moment.id}-1`,
                parentId: commentId,
                videoId: moment.id,
                authorId: moment.creatorId,
                authorName: moment.name,
                text: "Right? Keeping just 4 steady steps made all the difference.",
                createdAt: createdAt + 2 * MINUTE_MS,
                likedBy: ["creator-amara", "creator-nia"],
              },
            ]
          : moment.id === "m-tiana" && idx === 0
            ? [
                {
                  id: `vcr-${moment.id}-1`,
                  parentId: commentId,
                  videoId: moment.id,
                  authorId: moment.creatorId,
                  authorName: moment.name,
                  text: "Yes! Giving niacinamide 60 seconds completely stops pilling under SPF.",
                  createdAt: createdAt + 12 * MINUTE_MS,
                  likedBy: ["creator-zuri"],
                },
              ]
            : [];

      return {
        id: commentId,
        videoId: moment.id,
        authorId: `seed-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        authorName: item.name,
        text: item.text,
        createdAt,
        likedBy: baseLikes,
        replies,
      };
    });

    // Store newest first
    comments.sort((a, b) => b.createdAt - a.createdAt);
    seeded[moment.id] = comments;
  }

  return seeded;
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
