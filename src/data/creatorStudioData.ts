export interface CreatorQuestionItem {
  id: string;
  authorName: string;
  authorAvatar: string;
  timeAgo: string;
  circleId?: string;
  circleName: string;
  question: string;
  answered: boolean;
  answer?: string;
  answeredAt?: string;
}

export interface CreatorMemberItem {
  id: string;
  name: string;
  avatar: string;
  joinedAgo: string;
  skinType: string;
  startedRitual: boolean;
  trackingProduct: boolean;
  role?: "Member" | "Moderator";
}

export interface CreatorActivityItem {
  id: string;
  type: "all" | "circle" | "question" | "post" | "ritual" | "product" | "follower";
  title: string;
  detail?: string;
  timeAgo: string;
  circleId?: string;
  questionId?: string;
  momentId?: string;
  ritualId?: string;
}

export const INITIAL_CREATOR_QUESTIONS: CreatorQuestionItem[] = [
  {
    id: "cq-1",
    authorName: "Teni O.",
    authorAvatar: "/assets/journal/cleansing.webp",
    timeAgo: "12m ago",
    circleId: "circle-glow",
    circleName: "Glow Circle 💛",
    question: "Can I use Niacinamide with Vitamin C in the same routine?",
    answered: false,
  },
  {
    id: "cq-2",
    authorName: "Amara K.",
    authorAvatar: "/assets/journal/sensitivity.webp",
    timeAgo: "36m ago",
    circleId: "circle-glow",
    circleName: "Glow Circle 💛",
    question: "What's a good routine for dark spots and uneven tone?",
    answered: false,
  },
  {
    id: "cq-3",
    authorName: "Ifeoma D.",
    authorAvatar: "/assets/journal/shine.webp",
    timeAgo: "2h ago",
    circleId: "circle-glow",
    circleName: "Glow Circle 💛",
    question: "Have you tried this serum for acne? How has it worked for you?",
    answered: false,
  },
  {
    id: "cq-4",
    authorName: "Zainab M.",
    authorAvatar: "/assets/journal/skin-progress-example.webp",
    timeAgo: "3h ago",
    circleId: "circle-barrier",
    circleName: "Barrier Repair Circle",
    question: "Can you share your current barrier repair routine?",
    answered: false,
  },
  {
    id: "cq-5",
    authorName: "Kemi R.",
    authorAvatar: "/assets/search-home/categories/care.jpg",
    timeAgo: "5h ago",
    circleId: "circle-glow",
    circleName: "Glow Circle 💛",
    question: "How do you avoid pilling when layering SPF over moisturizer?",
    answered: true,
    answer: "Wait 2 full minutes for your moisturizer to sink in completely. Then pat your sunscreen gently instead of rubbing vigorously!",
    answeredAt: "4h ago",
  },
  {
    id: "cq-6",
    authorName: "Sade A.",
    authorAvatar: "/assets/search-home/categories/style.jpg",
    timeAgo: "1d ago",
    circleId: "circle-glow",
    circleName: "Glow Circle 💛",
    question: "Which cleanser do you recommend for dry weather?",
    answered: true,
    answer: "A gentle milky or non-foaming hydrating cleanser with ceramides and glycerin works wonders without stripping your barrier.",
    answeredAt: "22h ago",
  },
  {
    id: "cq-7",
    authorName: "Chioma N.",
    authorAvatar: "/assets/journal/cleansing.webp",
    timeAgo: "2d ago",
    circleId: "circle-barrier",
    circleName: "Barrier Repair Circle",
    question: "What are the earliest signs that my skin barrier is healing?",
    answered: true,
    answer: "Less stinging upon washing, reduced erythema around the cheeks, and your skin retaining natural moisture for hours longer.",
    answeredAt: "1d ago",
  },
];

export const INITIAL_CIRCLE_MEMBERS: CreatorMemberItem[] = [
  {
    id: "mem-1",
    name: "Amara K.",
    avatar: "/assets/journal/sensitivity.webp",
    joinedAgo: "Joined 2 days ago",
    skinType: "Combination",
    startedRitual: true,
    trackingProduct: true,
  },
  {
    id: "mem-2",
    name: "Teni O.",
    avatar: "/assets/journal/cleansing.webp",
    joinedAgo: "Joined 3 days ago",
    skinType: "Oily",
    startedRitual: false,
    trackingProduct: true,
  },
  {
    id: "mem-3",
    name: "Zainab M.",
    avatar: "/assets/journal/skin-progress-example.webp",
    joinedAgo: "Joined 4 days ago",
    skinType: "Dry",
    startedRitual: true,
    trackingProduct: false,
  },
  {
    id: "mem-4",
    name: "Ifeoma D.",
    avatar: "/assets/journal/shine.webp",
    joinedAgo: "Joined 5 days ago",
    skinType: "Sensitive",
    startedRitual: true,
    trackingProduct: true,
  },
  {
    id: "mem-5",
    name: "Kemi R.",
    avatar: "/assets/search-home/categories/care.jpg",
    joinedAgo: "Joined 6 days ago",
    skinType: "Combination",
    startedRitual: false,
    trackingProduct: true,
  },
  {
    id: "mem-6",
    name: "Sade A.",
    avatar: "/assets/search-home/categories/style.jpg",
    joinedAgo: "Joined 1 week ago",
    skinType: "Oily",
    startedRitual: true,
    trackingProduct: false,
  },
  {
    id: "mem-7",
    name: "Chioma N.",
    avatar: "/assets/journal/cleansing.webp",
    joinedAgo: "Joined 1 week ago",
    skinType: "Combination",
    startedRitual: true,
    trackingProduct: true,
  },
  {
    id: "mem-8",
    name: "Folake B.",
    avatar: "/assets/journal/sensitivity.webp",
    joinedAgo: "Joined 2 weeks ago",
    skinType: "Dry",
    startedRitual: false,
    trackingProduct: true,
  },
];

export const INITIAL_CREATOR_ACTIVITIES: CreatorActivityItem[] = [
  {
    id: "act-1",
    type: "circle",
    title: "24 new people joined Glow Circle 💛",
    timeAgo: "12m ago",
    circleId: "circle-glow",
  },
  {
    id: "act-2",
    type: "question",
    title: "New question in Glow Circle",
    detail: '"Can I use retinol if I have sensitive skin?"',
    timeAgo: "36m ago",
    circleId: "circle-glow",
    questionId: "cq-1",
  },
  {
    id: "act-3",
    type: "post",
    title: '8 people commented on your post "My Morning Routine ☀️"',
    timeAgo: "1h ago",
    momentId: "m-morning-1",
  },
  {
    id: "act-4",
    type: "ritual",
    title: "37 people started a Ritual in your Glow Circle",
    timeAgo: "2h ago",
    circleId: "circle-glow",
    ritualId: "rit-morning-glow",
  },
  {
    id: "act-5",
    type: "product",
    title: "19 people started tracking a product",
    detail: "The Ordinary Niacinamide 10%",
    timeAgo: "3h ago",
  },
  {
    id: "act-6",
    type: "follower",
    title: "You gained 56 new followers",
    timeAgo: "4h ago",
  },
  {
    id: "act-7",
    type: "circle",
    title: "Barrier Repair Circle reached 890 members",
    timeAgo: "6h ago",
    circleId: "circle-barrier",
  },
  {
    id: "act-8",
    type: "post",
    title: "14 people saved your GRWM Moment",
    timeAgo: "12h ago",
  },
];

export const MOMENT_FORMAT_PREVIEWS = [
  {
    id: "my-morning",
    title: "My Morning",
    subtitle: "A step-by-step start",
    image: "/assets/journal/shine.webp",
  },
  {
    id: "grwm",
    title: "GRWM",
    subtitle: "Real daily routine",
    image: "/assets/journal/cleansing.webp",
  },
  {
    id: "currently-using",
    title: "Currently Using",
    subtitle: "Shelf & actives update",
    image: "/assets/journal/sensitivity.webp",
  },
  {
    id: "product-story",
    title: "Product Story",
    subtitle: "Texture & 4-week proof",
    image: "/assets/journal/skin-progress-example.webp",
  },
];
