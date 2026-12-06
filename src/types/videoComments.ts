export interface VideoCommentReply {
  id: string;
  parentId: string;
  videoId: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: number;
  likedBy: string[];
}

export interface VideoComment {
  id: string;
  videoId: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: number;
  likedBy: string[];
  replies: VideoCommentReply[];
}

export interface ReplyingToTarget {
  parentCommentId: string;
  authorName: string;
}

export interface VideoCommentSheetProps {
  videoId: string;
  currentUserId: string;
  currentUserName: string;
  open: boolean;
  onClose: () => void;
}
