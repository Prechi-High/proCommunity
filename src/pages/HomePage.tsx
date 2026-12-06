import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Bookmark,
  Calendar,
  ChevronRight,
  Droplet,
  Eye,
  Flag,
  Flame,
  Heart,
  HelpCircle,
  Layers,
  MessageCircle,
  Mic,
  MoreHorizontal,
  Play,
  Plus,
  Radio,
  Share2,
  Sparkles,
  Tag,
  Target,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";
import {
  EmptyState,
  MomentCard,
  QuestionCard,
  SafeImage,
  formatCompactCount,
  getMomentHashtags,
} from "@/components/ui/Primitives";
import {
  CATALOG_PRODUCTS,
  HOME_HOT_CARDS,
  HOME_STORY_RAIL,
  HOME_VISUALS,
} from "@/data/runtimeData";
import { useModerationStore } from "@/store/useModerationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { HomeFeedFilter } from "@/types/unmask";

const QUICK_CATEGORIES = [
  { id: "questions", label: "Q&A", Icon: HelpCircle },
  { id: "products", label: "Products", Icon: Sparkles },
  { id: "rituals", label: "Rituals", Icon: Layers },
  { id: "circles", label: "Circles", Icon: Users },
  { id: "contests", label: "Content", Icon: Trophy },
  { id: "brands", label: "Brands", Icon: Tag },
] as const;

export function HomePage() {
  const [activeCategoryFilter, setActiveCategoryFilter] =
    useState<HomeFeedFilter | null>(null);
  const [featuredProfilePopupOpen, setFeaturedProfilePopupOpen] = useState(false);
  const [featuredMenuOpen, setFeaturedMenuOpen] = useState(false);
  const featuredProfileAnchorRef = useRef<HTMLDivElement>(null);
  const featuredMenuAnchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!featuredProfilePopupOpen && !featuredMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (!featuredProfileAnchorRef.current?.contains(e.target as Node)) {
        setFeaturedProfilePopupOpen(false);
      }
      if (!featuredMenuAnchorRef.current?.contains(e.target as Node)) {
        setFeaturedMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFeaturedProfilePopupOpen(false);
        setFeaturedMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [featuredProfilePopupOpen, featuredMenuOpen]);

  const moments = useUnmaskStore((s) => s.moments);
  const creators = useUnmaskStore((s) => s.creators);
  const likedMoments = useUnmaskStore((s) => s.likedMoments);
  const savedMoments = useUnmaskStore((s) => s.savedMoments);
  const toggleLikeMoment = useUnmaskStore((s) => s.toggleLikeMoment);
  const toggleSaveMoment = useUnmaskStore((s) => s.toggleSaveMoment);
  const openReportSheet = useModerationStore((s) => s.openReportSheet);
  const removedContentIds = useModerationStore((s) => s.removedContentIds);

  const questions = useUnmaskStore((s) => s.questions);
  const rituals = useUnmaskStore((s) => s.rituals);
  const circles = useUnmaskStore((s) => s.circles);
  const ritualSessions = useUnmaskStore((s) => s.ritualSessions);
  const joinedSessions = useUnmaskStore((s) => s.joinedSessions);
  const joinRitualSession = useUnmaskStore((s) => s.joinRitualSession);
  const prompts = useUnmaskStore((s) => s.prompts);
  const joinedPrompts = useUnmaskStore((s) => s.joinedPrompts);
  const joinPrompt = useUnmaskStore((s) => s.joinPrompt);
  const profile = useUnmaskStore((s) => s.profile);

  const setRoute = useUnmaskStore((s) => s.setRoute);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);
  const openStoryViewer = useUnmaskStore((s) => s.openStoryViewer);
  const openAskModal = useUnmaskStore((s) => s.openAskModal);

  const challengeJoined = !!joinedPrompts["challenge-routine-reset"];
  const challengeCount = 12840 + (challengeJoined ? 1 : 0);

  const activeRitual = rituals.find(
    (r) => r.creatorId === profile.id && r.status === "active",
  );

  // Featured post (Maya Cole 4-Week Skin Reset, or newest user post if user just published one)
  const mayaFeaturedMoment =
    moments.find((m) => m.id === "m-maya-reset") ?? moments[0];
  const userPublishedMoments = moments.filter((m) => m.isYours);

  // Featured question (CeraVe oily skin)
  const featuredQuestion =
    questions.find((q) => q.id === "q-cerave-oily-skin") ?? questions[0];

  // Top circles matching "From Your Circles"
  const featuredCircles = useMemo(() => {
    const preferredIds = ["circle-tara", "circle-glow", "circle-acne", "circle-ingredients"];
    const picked = preferredIds
      .map((cid) => circles.find((c) => c.id === cid))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    return picked.length ? picked : circles.slice(0, 3);
  }, [circles]);

  // Extra feed items below Brand Spotlight (or when category filter is active)
  const extraFeedItems = useMemo(() => {
    const restMoments = moments.filter(
      (m) => m.id !== mayaFeaturedMoment?.id && !removedContentIds[m.id],
    );
    const restQuestions = questions.filter((q) => q.id !== featuredQuestion?.id);

    if (activeCategoryFilter === "questions") {
      return questions.map((q) => ({ type: "question" as const, id: q.id, data: q }));
    }
    if (activeCategoryFilter === "circles") {
      return restMoments
        .filter((m) => m.circleId)
        .map((m) => ({ type: "moment" as const, id: m.id, data: m }));
    }

    const mixed: (
      | { type: "moment"; id: string; data: (typeof moments)[number] }
      | { type: "question"; id: string; data: (typeof questions)[number] }
    )[] = [];
    const maxLen = Math.max(restMoments.length, restQuestions.length);
    for (let i = 0; i < maxLen; i++) {
      if (restMoments[i]) {
        mixed.push({
          type: "moment",
          id: `mom-${restMoments[i].id}`,
          data: restMoments[i],
        });
      }
      if (restQuestions[i]) {
        mixed.push({
          type: "question",
          id: `que-${restQuestions[i].id}`,
          data: restQuestions[i],
        });
      }
    }
    return mixed;
  }, [moments, questions, mayaFeaturedMoment?.id, featuredQuestion?.id, activeCategoryFilter, removedContentIds]);

  const handleQuickCategory = (id: (typeof QUICK_CATEGORIES)[number]["id"]) => {
    if (id === "questions") {
      setActiveCategoryFilter((prev) => (prev === "questions" ? null : "questions"));
      return;
    }
    if (id === "products") {
      setRoute("discover");
      return;
    }
    if (id === "rituals") {
      setRoute("ritual");
      return;
    }
    if (id === "circles") {
      navigateContext({ type: "circle", id: featuredCircles[0]?.id ?? "circle-glow" });
      return;
    }
    if (id === "contests") {
      joinPrompt("challenge-routine-reset");
      openMomentComposer("Skin update");
      return;
    }
    if (id === "brands") {
      navigateContext({ type: "brand", id: "brand-cerave" });
    }
  };

  const handleStoryClick = (storyIndex: number) => {
    const item = HOME_STORY_RAIL[storyIndex];
    if (!item) return;
    if ("brandId" in item && item.brandId) {
      navigateContext({ type: "brand", id: item.brandId });
      return;
    }
    const queue = HOME_STORY_RAIL.map((s) => {
      const matched = moments.find((m) => m.id === s.momentId);
      return (
        matched ?? {
          ...moments[0],
          id: s.id,
          name: s.label,
          face: s.avatar,
          media: s.avatar,
        }
      );
    });
    openStoryViewer(queue, storyIndex);
  };

  const mayaLiked = mayaFeaturedMoment ? !!likedMoments[mayaFeaturedMoment.id] : false;
  const mayaSaved = mayaFeaturedMoment ? !!savedMoments[mayaFeaturedMoment.id] : false;
  const mayaHashtags = mayaFeaturedMoment ? getMomentHashtags(mayaFeaturedMoment) : [];

  const liveSession =
    ritualSessions.find((s) => s.mode === "Live") ?? ritualSessions[0];
  const audioSession =
    ritualSessions.find((s) => s.mode === "Audio Room") ?? ritualSessions[1];
  const ritualSession =
    ritualSessions.find((s) => s.mode === "Ritual Session") ?? ritualSessions[2];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_310px] gap-8 items-start pb-[calc(96px+env(safe-area-inset-bottom,0px))] lg:pb-0">
      {/* Primary Column (matches exact vertical flow of reference UI) */}
      <div className="space-y-4 min-w-0">
        {/* 1. Stories Rail */}
        <section aria-label="Stories">
          <div className="flex items-start gap-3 overflow-x-auto no-scrollbar pb-1">
            {/* Your Story */}
            <button
              type="button"
              onClick={() => openMomentComposer("Morning routine")}
              className="w-[66px] shrink-0 flex flex-col items-center gap-1.5 cursor-pointer group"
            >
              <span className="w-[62px] h-[62px] rounded-full bg-[#F7F2F3] dark:bg-[#120C0E] border-2 border-dashed border-[#801126]/80 dark:border-[#A2233A] flex items-center justify-center transition-transform duration-150 group-hover:scale-[1.03]">
                <Plus size={22} strokeWidth={2} className="text-[#690719] dark:text-[#D1687A]" />
              </span>
              <span className="text-[11.5px] font-medium text-[#111111] dark:text-[#F5F3F2] whitespace-nowrap">
                Your Story
              </span>
            </button>

            {HOME_STORY_RAIL.map((story, idx) => (
              <button
                key={story.id}
                type="button"
                onClick={() => handleStoryClick(idx)}
                className="w-[66px] shrink-0 flex flex-col items-center gap-1.5 cursor-pointer group"
              >
                <span className="w-[62px] h-[62px] rounded-full p-[2px] bg-gradient-to-tr from-[#690719] via-[#9E243B] to-[#DF8B99] dark:from-[#7A0B20] dark:via-[#9E2238] dark:to-[#4A1C26] transition-transform duration-150 group-hover:scale-[1.03]">
                  <span className="block w-full h-full rounded-full p-[2px] bg-[#FFFFFF] dark:bg-[#0A0607] overflow-hidden">
                    {"isBrandLogo" in story && story.isBrandLogo ? (
                      <span className="w-full h-full rounded-full bg-white flex flex-col items-center justify-center px-1">
                        <span className="text-[12px] font-bold tracking-tight text-[#005B9F] leading-none">
                          CeraVe
                        </span>
                        <span className="text-[6px] text-[#005B9F]/75 leading-tight mt-0.5 text-center">
                          Skincare
                        </span>
                      </span>
                    ) : (
                      <SafeImage
                        src={story.avatar}
                        alt={story.label}
                        className="w-full h-full rounded-full object-cover"
                      />
                    )}
                  </span>
                </span>
                <span className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-[#111111] dark:text-[#F5F3F2] max-w-full">
                  <span className="truncate">{story.label}</span>
                  {story.verified ? (
                    <BadgeCheck
                      size={12}
                      className="text-[#690719] dark:text-[#D1687A] shrink-0 fill-[#690719]/15 dark:fill-[#7A0B20]/30"
                    />
                  ) : null}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* 2. Community Challenge Banner ("The Routine Reset") */}
        <section
          aria-label="Community Challenge: The Routine Reset"
          className="relative rounded-[22px] overflow-hidden bg-gradient-to-r from-[#FAF0F2] via-[#F6E4E9] to-[#EBD2D9] dark:from-[#160E10] dark:via-[#120C0E] dark:to-[#0C0708] border border-[#EFE2E5] dark:border-[#261C1F] min-h-[176px] sm:min-h-[192px] flex items-center"
        >
          {/* Curved Geometric Wing on Right */}
          <svg
            aria-hidden="true"
            viewBox="0 0 260 200"
            className="absolute right-0 top-0 h-full w-[52%] sm:w-[46%] pointer-events-none"
            preserveAspectRatio="none"
          >
            <path
              d="M90,0 C30,60 40,145 0,200 L260,200 L260,0 Z"
              className="fill-[#C99EA7]/40 dark:fill-[#221519]/65"
            />
            <path
              d="M155,0 C115,65 125,145 85,200 L260,200 L260,0 Z"
              className="fill-[#8E3547]/40 dark:fill-[#0A0607]/85"
            />
          </svg>

          {/* Portrait Blend */}
          <div className="absolute right-0 sm:right-[19%] top-0 bottom-0 w-[44%] sm:w-[38%] pointer-events-none">
            <SafeImage
              src={HOME_VISUALS.challengePortrait}
              alt="Routine Reset community member"
              className="w-full h-full object-cover object-top"
            />
            <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#F7E5EA] via-[#F7E5EA]/70 to-transparent dark:from-[#120C0E] dark:via-[#120C0E]/70" />
            <div className="absolute inset-y-0 right-0 w-10 sm:w-12 bg-gradient-to-l from-[#D5B2BB]/75 to-transparent dark:from-[#0C0708]/80" />
          </div>

          {/* Left Copy & CTA */}
          <div className="relative z-10 p-4 sm:p-6 max-w-[66%] sm:max-w-[56%] space-y-1.5">
            <p className="text-[10.5px] sm:text-[11px] font-bold tracking-[0.06em] uppercase text-[#690719] dark:text-[#D1687A]">
              COMMUNITY CHALLENGE
            </p>
            <h1 className="text-[24px] sm:text-[30px] font-bold leading-[1.06] tracking-[-0.025em] text-[#4A0613] dark:text-[#F5F3F2] text-balance">
              The
              <br />
              Routine Reset
            </h1>
            <p className="text-[12px] sm:text-[13px] leading-snug text-[#5B4146] dark:text-[#CFC8C9] pt-0.5">
              Build a daily routine and see the results in 30 days.
            </p>

            {/* Narrow-screen Participation Box below description so right-side hero image stays clear */}
            <div className="sm:hidden pt-1">
              <div className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-[12px] bg-white/85 dark:bg-[#0A0607]/80 backdrop-blur-md border border-white/70 dark:border-white/15 shadow-sm">
                <Users size={13} className="text-[#4A0613] dark:text-[#F5F3F2] shrink-0" />
                <span className="text-[12px] font-bold text-[#2A060D] dark:text-[#F5F3F2] tabular-nums whitespace-nowrap">
                  {challengeCount.toLocaleString()}
                </span>
                <span className="text-[11px] font-medium text-[#522C34] dark:text-[#D8D1D2] whitespace-nowrap">
                  already in
                </span>
                <div className="flex items-center -space-x-1.5 pl-0.5">
                  <SafeImage
                    src={HOME_VISUALS.avatarAmara}
                    alt="Participant"
                    className="w-5 h-5 rounded-full object-cover ring-1 ring-white dark:ring-[#120C0E]"
                  />
                  <SafeImage
                    src={HOME_VISUALS.avatarTobi}
                    alt="Participant"
                    className="w-5 h-5 rounded-full object-cover ring-1 ring-white dark:ring-[#120C0E]"
                  />
                  <SafeImage
                    src={HOME_VISUALS.avatarZara}
                    alt="Participant"
                    className="w-5 h-5 rounded-full object-cover ring-1 ring-white dark:ring-[#120C0E]"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  joinPrompt("challenge-routine-reset");
                  if (challengeJoined) setRoute("ritual");
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-full bg-gradient-to-r from-[#6D081B] to-[#4A0410] hover:from-[#801126] hover:to-[#5C0616] dark:from-[#7A0B20] dark:to-[#690719] dark:hover:from-[#8F122A] dark:hover:to-[#7A0B20] text-white dark:text-[#F5F3F2] text-[12px] sm:text-[12.5px] font-semibold inline-flex items-center gap-1.5 shadow-sm transition-all cursor-pointer whitespace-nowrap"
              >
                <span>
                  {challengeJoined ? "In Challenge · Open Ritual" : "Join the Challenge"}
                </span>
                <ArrowRight size={13} strokeWidth={2.2} />
              </button>
            </div>
          </div>

          {/* Desktop/Tablet Far Right Participation Cluster with Readable Backing */}
          <div className="hidden sm:flex relative z-10 ml-auto mr-5 my-3 px-3 py-2.5 rounded-[16px] bg-white/85 dark:bg-[#0A0607]/80 backdrop-blur-md border border-white/70 dark:border-white/15 shadow-sm flex-col items-center text-center shrink-0">
            <Users size={15} className="text-[#4A0613] dark:text-[#F5F3F2] mb-1" />
            <span className="text-[16px] font-bold leading-none text-[#2A060D] dark:text-[#F5F3F2] tabular-nums">
              {challengeCount.toLocaleString()}
            </span>
            <span className="text-[11px] font-medium text-[#522C34] dark:text-[#D8D1D2] mt-0.5 whitespace-nowrap">
              already in
            </span>
            <div className="flex items-center -space-x-2 mt-2">
              <SafeImage
                src={HOME_VISUALS.avatarAmara}
                alt="Participant"
                className="w-6 h-6 rounded-full object-cover ring-2 ring-white dark:ring-[#120C0E]"
              />
              <SafeImage
                src={HOME_VISUALS.avatarTobi}
                alt="Participant"
                className="w-6 h-6 rounded-full object-cover ring-2 ring-white dark:ring-[#120C0E]"
              />
              <SafeImage
                src={HOME_VISUALS.avatarZara}
                alt="Participant"
                className="w-6 h-6 rounded-full object-cover ring-2 ring-white dark:ring-[#120C0E]"
              />
            </div>
          </div>
        </section>

        {/* 3. Quick Category Strip (Horizontally scrollable, partial 5th chip + right-edge fade on mobile) */}
        <section aria-label="Quick categories" className="relative">
          <div className="flex items-stretch gap-2 sm:gap-2.5 overflow-x-auto no-scrollbar pb-0.5 pr-5 sm:pr-0">
            {QUICK_CATEGORIES.map(({ id, label, Icon }) => {
              const isActive =
                (id === "questions" && activeCategoryFilter === "questions") ||
                (id === "circles" && activeCategoryFilter === "circles");
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleQuickCategory(id)}
                  className={`h-[64px] w-[calc((100%-32px)/4.4)] min-w-[68px] sm:w-auto sm:flex-1 sm:min-w-0 px-2.5 sm:px-3 py-2 rounded-[14px] border flex flex-col items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[#FDF2F4] dark:bg-[#1B1316] border-[#690719] dark:border-[#7A0B20]"
                      : "bg-[#FAF8F8] dark:bg-[#120C0E] border-[#ECE8E8] dark:border-[#261C1F] hover:border-[#690719]/40 dark:hover:border-[#3A2B30]"
                  }`}
                >
                  <Icon
                    size={17}
                    strokeWidth={1.85}
                    className="text-[#690719] dark:text-[#D1687A] shrink-0"
                  />
                  <span className="text-[11.5px] font-medium leading-none text-[#2A1B1D] dark:text-[#F5F3F2] whitespace-nowrap">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className="sm:hidden pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#FFFFFF] via-[#FFFFFF]/75 to-transparent dark:from-[#0A0607] dark:via-[#0A0607]/75"
          />
        </section>

        {/* Optional User-Published Moments appear cleanly at the top when the user posts */}
        {userPublishedMoments.length > 0 ? (
          <div className="space-y-4">
            {userPublishedMoments.map((m) => (
              <MomentCard key={m.id} moment={m} />
            ))}
          </div>
        ) : null}

        {/* Filtered View Banner if user toggled Questions filter */}
        {activeCategoryFilter === "questions" ? (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-[#111111] dark:text-[#F5F3F2]">
                Community Questions
              </h2>
              <button
                type="button"
                onClick={() => setActiveCategoryFilter(null)}
                className="min-h-[44px] px-2 -mr-2 text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] inline-flex items-center cursor-pointer"
              >
                Show full feed
              </button>
            </div>
            <div className="space-y-4">
              {questions.map((q) => (
                <QuestionCard key={q.id} question={q} />
              ))}
            </div>
          </section>
        ) : null}

        {/* 4. Happening Now */}
        <section aria-label="Happening Now" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-[16px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2]">
                Happening Now
              </h2>
              <span
                aria-label="Live sessions active"
                className="w-2.5 h-2.5 rounded-full bg-[#C81E3A] dark:bg-[#D1687A]"
              />
            </div>
            <button
              type="button"
              onClick={() => navigateContext({ type: "circle", id: featuredCircles[0]?.id ?? "circle-glow" })}
              className="min-h-[44px] px-2 -mr-2 text-[12.5px] font-semibold text-[#690719] dark:text-[#D1687A] inline-flex items-center gap-0.5 cursor-pointer hover:underline"
            >
              <span>See all</span>
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {/* Card 1: Live Session Card */}
            {liveSession ? (
              <button
                type="button"
                onClick={() => {
                  joinRitualSession(liveSession.id);
                  if (liveSession.circleId) {
                    navigateContext({ type: "circle", id: liveSession.circleId });
                  }
                }}
                className="relative w-[264px] sm:w-[276px] min-h-[104px] rounded-[16px] overflow-hidden bg-gradient-to-r from-[#6D081B] via-[#550413] to-[#36020C] dark:from-[#1B1215] dark:via-[#140D10] dark:to-[#0C0708] dark:border dark:border-[#261C1F] text-white p-3.5 text-left flex justify-between gap-2 shrink-0 cursor-pointer group"
              >
                <div className="relative z-10 flex-1 min-w-0 pr-[76px] flex flex-col justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/90 dark:text-[#D1687A] whitespace-nowrap">
                    <Radio size={12} />
                    <span>Live</span>
                  </span>
                  <p className="text-[13.5px] font-semibold leading-snug text-white dark:text-[#F5F3F2] line-clamp-2">
                    {liveSession.title}
                  </p>
                </div>

                <div className="absolute right-0 top-0 bottom-0 w-[104px] pointer-events-none">
                  <SafeImage
                    src={HOME_VISUALS.mayaResetMedia}
                    alt={liveSession.title}
                    className="w-full h-full object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#550413] via-[#550413]/45 to-transparent dark:from-[#140D10] dark:via-[#140D10]/55" />
                </div>

                <span className="relative z-10 self-end inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-xs text-[10.5px] font-semibold text-white tabular-nums shrink-0">
                  <Eye size={11} />
                  <span>
                    {joinedSessions[liveSession.id]
                      ? formatCompactCount(liveSession.participantsCount + 1)
                      : "1.2K"}
                  </span>
                </span>
              </button>
            ) : null}

            {/* Card 2: Audio Room */}
            {audioSession ? (
              <button
                type="button"
                onClick={() => {
                  joinRitualSession(audioSession.id);
                  if (audioSession.circleId) {
                    navigateContext({ type: "circle", id: audioSession.circleId });
                  }
                }}
                className="w-[264px] sm:w-[276px] min-h-[104px] rounded-[16px] bg-[#FAF8F8] dark:bg-[#120C0E] border border-[#ECE8E8] dark:border-[#261C1F] p-3.5 text-left flex items-stretch justify-between gap-2.5 shrink-0 cursor-pointer hover:border-[#690719]/40 dark:hover:border-[#3A2B30] transition-colors"
              >
                <div className="flex flex-col justify-between gap-2 flex-1 min-w-0">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#690719] dark:text-[#D1687A] whitespace-nowrap">
                    <Mic size={12} />
                    <span>Audio Room</span>
                  </span>
                  <p className="text-[13.5px] font-semibold leading-snug text-[#111111] dark:text-[#F5F3F2] line-clamp-2">
                    {audioSession.title}
                  </p>
                </div>

                <div className="flex flex-col items-end justify-end gap-1.5 shrink-0">
                  <div className="flex items-center -space-x-2">
                    <SafeImage
                      src={HOME_VISUALS.avatarAmara}
                      alt="Listener"
                      className="w-6 h-6 rounded-full object-cover ring-2 ring-[#FAF8F8] dark:ring-[#120C0E]"
                    />
                    <SafeImage
                      src={HOME_VISUALS.avatarTobi}
                      alt="Listener"
                      className="w-6 h-6 rounded-full object-cover ring-2 ring-[#FAF8F8] dark:ring-[#120C0E]"
                    />
                    <SafeImage
                      src={HOME_VISUALS.avatarNia}
                      alt="Listener"
                      className="w-6 h-6 rounded-full object-cover ring-2 ring-[#FAF8F8] dark:ring-[#120C0E]"
                    />
                  </div>
                  <span className="text-[11px] text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums whitespace-nowrap">
                    {audioSession.participantsCount} inside
                  </span>
                </div>
              </button>
            ) : null}

            {/* Card 3: Ritual Session */}
            {ritualSession ? (
              <button
                type="button"
                onClick={() => {
                  joinRitualSession(ritualSession.id);
                  navigateContext({ type: "session", id: ritualSession.id });
                }}
                className="w-[264px] sm:w-[276px] min-h-[104px] rounded-[16px] bg-[#FAF8F8] dark:bg-[#120C0E] border border-[#ECE8E8] dark:border-[#261C1F] p-3.5 text-left flex items-stretch justify-between gap-2.5 shrink-0 cursor-pointer hover:border-[#690719]/40 dark:hover:border-[#3A2B30] transition-colors"
              >
                <div className="flex flex-col justify-between gap-2 flex-1 min-w-0">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#690719] dark:text-[#D1687A] whitespace-nowrap">
                    <Calendar size={12} />
                    <span>Ritual Session</span>
                  </span>
                  <p className="text-[13.5px] font-semibold leading-snug text-[#111111] dark:text-[#F5F3F2] line-clamp-2">
                    {ritualSession.title}
                  </p>
                </div>

                <div className="flex flex-col items-end justify-end gap-1.5 shrink-0">
                  <div className="flex items-center -space-x-2">
                    <SafeImage
                      src={HOME_VISUALS.avatarMaya}
                      alt="Participant"
                      className="w-6 h-6 rounded-full object-cover ring-2 ring-[#FAF8F8] dark:ring-[#120C0E]"
                    />
                    <SafeImage
                      src={HOME_VISUALS.avatarZara}
                      alt="Participant"
                      className="w-6 h-6 rounded-full object-cover ring-2 ring-[#FAF8F8] dark:ring-[#120C0E]"
                    />
                    <SafeImage
                      src={HOME_VISUALS.avatarAmara}
                      alt="Participant"
                      className="w-6 h-6 rounded-full object-cover ring-2 ring-[#FAF8F8] dark:ring-[#120C0E]"
                    />
                  </div>
                  <span className="text-[11px] text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums whitespace-nowrap">
                    {ritualSession.participantsCount} joined
                  </span>
                </div>
              </button>
            ) : null}
          </div>
        </section>

        {/* 5. Featured Video / Journey Post Card (Maya Cole) */}
        {mayaFeaturedMoment && !removedContentIds[mayaFeaturedMoment.id] ? (
          <article className="space-y-2.5">
            {/* Author Row */}
            <div
              ref={featuredProfileAnchorRef}
              className="relative flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  aria-label={`View ${mayaFeaturedMoment.name} profile summary`}
                  aria-expanded={featuredProfilePopupOpen}
                  onClick={() => setFeaturedProfilePopupOpen((prev) => !prev)}
                  className="w-11 h-11 rounded-full overflow-hidden shrink-0 cursor-pointer border border-[#E8E7E5] dark:border-[#261C1F]"
                >
                  <SafeImage
                    src={mayaFeaturedMoment.face}
                    alt={mayaFeaturedMoment.name}
                    className="w-full h-full object-cover"
                  />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-expanded={featuredProfilePopupOpen}
                      onClick={() => setFeaturedProfilePopupOpen((prev) => !prev)}
                      className="min-h-[44px] -my-2 inline-flex items-center gap-1 text-[14.5px] font-semibold text-[#111111] dark:text-[#F5F3F2] hover:underline cursor-pointer truncate max-w-full"
                    >
                      <span className="truncate">{mayaFeaturedMoment.name}</span>
                      <BadgeCheck
                        size={14}
                        className="text-[#690719] dark:text-[#D1687A] shrink-0"
                      />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                    <Users size={11} className="shrink-0" />
                    <button
                      type="button"
                      onClick={() =>
                        mayaFeaturedMoment.circleId &&
                        navigateContext({ type: "circle", id: mayaFeaturedMoment.circleId })
                      }
                      className="min-h-[44px] -my-2 inline-flex items-center hover:underline cursor-pointer truncate"
                    >
                      {mayaFeaturedMoment.circleName || "Glow Circle"}
                    </button>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">{mayaFeaturedMoment.timeLabel}</span>
                  </div>
                </div>
              </div>

              <div ref={featuredMenuAnchorRef} className="relative shrink-0">
                <button
                  type="button"
                  aria-label="Open moment options"
                  aria-expanded={featuredMenuOpen}
                  onClick={() => setFeaturedMenuOpen((prev) => !prev)}
                  className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-[#6B6B6B] dark:text-[#A8A1A2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] cursor-pointer shrink-0"
                >
                  <MoreHorizontal size={18} />
                </button>

                {featuredMenuOpen ? (
                  <div
                    role="menu"
                    aria-label="Moment actions"
                    className="absolute right-0 top-[calc(100%+4px)] z-30 w-44 rounded-[14px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] shadow-xl py-1.5"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setFeaturedMenuOpen(false);
                        navigateContext({ type: "moment", id: mayaFeaturedMoment.id });
                      }}
                      className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] flex items-center gap-2 cursor-pointer"
                    >
                      <Play size={14} className="text-[#6B6B6B] dark:text-[#A8A1A2]" />
                      <span>Watch video</span>
                    </button>
                    {!mayaFeaturedMoment.isYours &&
                    mayaFeaturedMoment.creatorId !== profile.id ? (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setFeaturedMenuOpen(false);
                          const matchedCreator = creators.find(
                            (c) => c.id === mayaFeaturedMoment.creatorId,
                          );
                          openReportSheet({
                            targetId: mayaFeaturedMoment.id,
                            targetType: "video",
                            creatorId: mayaFeaturedMoment.creatorId,
                            creatorName: mayaFeaturedMoment.name,
                            creatorHandle: matchedCreator?.handle
                              ? `@${matchedCreator.handle}`
                              : `@${mayaFeaturedMoment.name.toLowerCase().replace(/[^a-z0-9]+/g, "")}`,
                            creatorAvatar: mayaFeaturedMoment.face,
                            contentPreview: mayaFeaturedMoment.caption,
                            fullContent: mayaFeaturedMoment.caption,
                            contextLabel: `${mayaFeaturedMoment.circleName || "Unmask"} · Video`,
                            mediaUrl: mayaFeaturedMoment.media,
                          });
                        }}
                        className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-[#B91C1C] dark:text-[#D1687A] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] flex items-center gap-2 cursor-pointer"
                      >
                        <Flag size={14} />
                        <span>Report</span>
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {featuredProfilePopupOpen ? (
                <div
                  role="dialog"
                  aria-label={`${mayaFeaturedMoment.name} profile details`}
                  className="absolute left-0 top-[calc(100%+4px)] z-30 w-[248px] rounded-[16px] bg-[#FFFFFF] dark:bg-[#140E10] text-[#111111] dark:text-[#F5F3F2] border border-[#E8E7E5] dark:border-[#3A2B30] shadow-xl p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#690719] dark:text-[#D1687A]">
                      <Users size={13} className="shrink-0" />
                      <span>My Profile</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFeaturedProfilePopupOpen(false);
                        navigateContext({
                          type: "creator",
                          id: mayaFeaturedMoment.creatorId,
                        });
                      }}
                      className="min-h-[44px] -my-2 px-2 text-[11.5px] font-semibold text-[#690719] dark:text-[#D1687A] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>Open</span>
                      <ChevronRight size={12} />
                    </button>
                  </div>
                  <div className="space-y-1.5 text-[12px] text-[#4A4445] dark:text-[#CFC8C9]">
                    <div className="flex items-start gap-2">
                      <Droplet size={12} className="shrink-0 mt-0.5 text-[#690719] dark:text-[#D1687A]" />
                      <span>Skin Type: {mayaFeaturedMoment.skinType || "Combination"}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Target size={12} className="shrink-0 mt-0.5 text-[#690719] dark:text-[#D1687A]" />
                      <span>Skin Concerns: {mayaFeaturedMoment.concern || "Dullness, uneven texture"}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Layers size={12} className="shrink-0 mt-0.5 text-[#690719] dark:text-[#D1687A]" />
                      <span>Routine: {mayaFeaturedMoment.ritualTitle || "Morning Glow"}</span>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Video / Editorial Media Frame */}
            <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full rounded-[18px] overflow-hidden bg-[#161012] border border-[#E8E7E5] dark:border-[#261C1F]">
              <SafeImage
                src={mayaFeaturedMoment.media}
                alt={mayaFeaturedMoment.caption}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-black/25 pointer-events-none" />

              {/* Top-left Handwritten / Italic Editorial Script */}
              <div className="absolute top-3.5 left-4 z-10 pointer-events-none max-w-[145px] sm:max-w-[190px]">
                <p
                  className="text-white text-[18px] sm:text-[23px] font-serif italic leading-[1.1] drop-shadow"
                  style={{ transform: "rotate(-4deg)" }}
                >
                  My 4-Week
                  <br />
                  Skin Reset
                </p>
              </div>

              {/* Center Play Button */}
              <button
                type="button"
                aria-label="Watch 4-week skin reset moment"
                onClick={() => navigateContext({ type: "moment", id: mayaFeaturedMoment.id })}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-12 h-12 rounded-full bg-white/30 hover:bg-white/45 backdrop-blur-md border border-white/60 flex items-center justify-center text-white transition-transform hover:scale-105 cursor-pointer"
              >
                <Play size={20} className="fill-white ml-0.5" />
              </button>

              {/* Bottom-left Floating Routine Card */}
              <button
                type="button"
                onClick={() => setRoute("ritual")}
                className="absolute left-2.5 bottom-2.5 z-10 min-h-[44px] bg-white/95 dark:bg-[#120C0E]/95 backdrop-blur-sm border border-transparent dark:border-[#261C1F] rounded-[12px] p-1.5 pr-2.5 shadow-md flex items-center gap-2 cursor-pointer hover:scale-[1.01] transition-transform"
              >
                <div className="flex items-center -space-x-1.5 bg-[#F6F3F3] dark:bg-[#1B1316] rounded-[8px] px-1 py-0.5">
                  <SafeImage
                    src={HOME_VISUALS.cleanserThumb}
                    alt="Cleanser"
                    className="w-6 h-8 rounded-[4px] object-cover"
                  />
                  <SafeImage
                    src={HOME_VISUALS.serumThumb}
                    alt="Serum"
                    className="w-6 h-8 rounded-[4px] object-cover"
                  />
                  <SafeImage
                    src={HOME_VISUALS.spfThumb}
                    alt="SPF"
                    className="w-6 h-8 rounded-[4px] object-cover"
                  />
                </div>
                <span className="text-[11px] sm:text-[12px] font-semibold text-[#111111] dark:text-[#F5F3F2] inline-flex items-center gap-0.5 whitespace-nowrap">
                  <span>My Routine (4)</span>
                  <ChevronRight size={13} />
                </span>
              </button>

              {/* Bottom-right Video Duration */}
              <span className="absolute right-2.5 bottom-2.5 z-10 px-2 py-0.5 rounded-[6px] bg-black/70 text-white text-[11px] font-semibold tabular-nums">
                4:28
              </span>
            </div>

            {/* Caption Line with Creator Text and up to Two Hashtags */}
            <p
              onClick={() => navigateContext({ type: "moment", id: mayaFeaturedMoment.id })}
              className="text-[14.5px] sm:text-[15px] font-semibold leading-snug text-[#111111] dark:text-[#F5F3F2] cursor-pointer"
            >
              {mayaFeaturedMoment.caption}
              {mayaHashtags.length > 0 ? (
                <span className="text-[#690719] dark:text-[#D1687A] font-medium">
                  {" "}
                  {mayaHashtags.join(" ")}
                </span>
              ) : null}
            </p>

            {/* Context Tags Row (Clickable Interactive Context Buttons) */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  mayaFeaturedMoment.journeyId &&
                  navigateContext({ type: "journey", id: mayaFeaturedMoment.journeyId })
                }
                className="min-h-[44px] px-3 py-1.5 rounded-[10px] bg-[#FDF2F4] dark:bg-[#1B1316] border border-[#F0D4DA] dark:border-[#3A2227] text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
              >
                <TrendingUp size={13} />
                <span>Journey · Week 4</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  navigateContext({ type: "creator", id: mayaFeaturedMoment.creatorId })
                }
                className="min-h-[44px] px-3 py-1.5 rounded-[10px] bg-[#F7F6F5] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] text-[12px] font-medium text-[#4A4445] dark:text-[#A8A1A2] inline-flex items-center gap-1.5 cursor-pointer hover:border-[#690719]/35 dark:hover:border-[#3A2B30]"
              >
                <Droplet size={12} className="text-[#6B6B6B] dark:text-[#A8A1A2]" />
                <span>Combination Skin</span>
              </button>
            </div>

            {/* Engagement Row */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Like post"
                  onClick={() => toggleLikeMoment(mayaFeaturedMoment.id)}
                  className="min-h-[44px] min-w-[44px] -ml-1.5 px-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2] cursor-pointer tabular-nums"
                >
                  <Heart
                    size={18}
                    className={
                      mayaLiked
                        ? "fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]"
                        : "text-[#4A4445] dark:text-[#A8A1A2]"
                    }
                  />
                  <span>{formatCompactCount(mayaFeaturedMoment.likes).toUpperCase()}</span>
                </button>

                <button
                  type="button"
                  aria-label="Open comments"
                  onClick={() => navigateContext({ type: "moment", id: mayaFeaturedMoment.id })}
                  className="min-h-[44px] min-w-[44px] px-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2] cursor-pointer tabular-nums"
                >
                  <MessageCircle size={18} className="text-[#4A4445] dark:text-[#A8A1A2]" />
                  <span>{mayaFeaturedMoment.comments}</span>
                </button>

                <button
                  type="button"
                  aria-label="Share post"
                  onClick={() => {
                    if (navigator.share) {
                      void navigator.share({
                        title: `${mayaFeaturedMoment.name} on Unmask`,
                        text: mayaFeaturedMoment.caption,
                      });
                    }
                  }}
                  className="min-h-[44px] min-w-[44px] px-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2] cursor-pointer tabular-nums"
                >
                  <Share2 size={17} className="text-[#4A4445] dark:text-[#A8A1A2]" />
                  <span>102</span>
                </button>
              </div>

              <button
                type="button"
                aria-label={mayaSaved ? "Unsave post" : "Save post"}
                onClick={() => toggleSaveMoment(mayaFeaturedMoment.id)}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-[#4A4445] dark:text-[#A8A1A2] cursor-pointer"
              >
                <Bookmark
                  size={18}
                  className={
                    mayaSaved
                      ? "fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]"
                      : ""
                  }
                />
              </button>
            </div>
          </article>
        ) : null}

        {/* 6. Featured Question Card ("Has anyone used this with oily skin?") */}
        {featuredQuestion ? (
          <article
            onClick={() => navigateContext({ type: "question", id: featuredQuestion.id })}
            className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#ECE8E8] dark:border-[#261C1F] p-3.5 space-y-3 cursor-pointer hover:border-[#690719]/35 dark:hover:border-[#3A2B30] transition-colors"
          >
            <div className="flex items-start gap-3">
              <div className="w-[88px] h-[88px] rounded-[12px] bg-[#F7F6F5] dark:bg-[#1B1316] overflow-hidden shrink-0 border border-[#ECE8E8] dark:border-[#261C1F]">
                <SafeImage
                  src={featuredQuestion.productImage || HOME_VISUALS.cleanserThumb}
                  alt={featuredQuestion.productName || featuredQuestion.title}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#B31D38] dark:text-[#D1687A]">
                    <HelpCircle size={13} />
                    <span>Question</span>
                  </span>
                  <MoreHorizontal
                    size={16}
                    className="text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0"
                  />
                </div>
                <h3 className="text-[15.5px] font-bold leading-snug text-[#111111] dark:text-[#F5F3F2]">
                  {featuredQuestion.title}
                </h3>
                <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] flex items-center gap-1.5 flex-wrap tabular-nums">
                  <span>{featuredQuestion.productBrand || "CeraVe"}</span>
                  <span aria-hidden="true">·</span>
                  <span>{featuredQuestion.productName || "Foaming Cleanser"}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle size={11} />
                    <span>24 answers</span>
                  </span>
                </p>
              </div>
            </div>

            {featuredQuestion.answers[0] ? (
              <div className="rounded-[12px] bg-[#F7F4F4] dark:bg-[#1B1316] px-3 py-2 flex items-center gap-2.5">
                <SafeImage
                  src={HOME_VISUALS.avatarMaya}
                  alt={featuredQuestion.answers[0].author}
                  className="w-6 h-6 rounded-full object-cover shrink-0"
                />
                <div className="flex-1 min-w-0 flex items-center gap-1.5 text-[12px]">
                  <span className="font-semibold text-[#111111] dark:text-[#F5F3F2] whitespace-nowrap">
                    {featuredQuestion.answers[0].author}
                  </span>
                  <BadgeCheck
                    size={12}
                    className="text-[#690719] dark:text-[#D1687A] shrink-0"
                  />
                  <span className="text-[#4A4445] dark:text-[#A8A1A2] truncate">
                    {featuredQuestion.answers[0].body}
                  </span>
                </div>
                <ChevronRight
                  size={15}
                  className="text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0"
                />
              </div>
            ) : null}
          </article>
        ) : null}

        {/* 7. Hot on Unmask */}
        <section aria-label="Hot on Unmask" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Flame size={16} className="text-[#B31D38] dark:text-[#D1687A] fill-[#B31D38]/20" />
              <h2 className="text-[16px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2]">
                Hot on Unmask
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setRoute("discover")}
              className="min-h-[44px] px-2 -mr-2 text-[12.5px] font-semibold text-[#690719] dark:text-[#D1687A] inline-flex items-center gap-0.5 cursor-pointer hover:underline"
            >
              <span>See all</span>
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {HOME_HOT_CARDS.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => navigateContext(card.target)}
                className="min-w-[186px] min-h-[60px] rounded-[14px] bg-[#FAF8F8] dark:bg-[#120C0E] border border-[#ECE8E8] dark:border-[#261C1F] p-2 pr-3 flex items-center gap-2.5 text-left shrink-0 cursor-pointer hover:border-[#690719]/40 dark:hover:border-[#3A2B30] transition-colors"
              >
                <SafeImage
                  src={card.thumb}
                  alt={card.title}
                  className="w-11 h-11 rounded-[10px] object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate">
                    {card.title}
                  </p>
                  <p className="text-[11px] text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums">
                    {card.meta}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 8. From Your Circles */}
        <section aria-label="From Your Circles" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Users size={16} className="text-[#690719] dark:text-[#D1687A]" />
              <h2 className="text-[16px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2]">
                From Your Circles
              </h2>
            </div>
            <button
              type="button"
              onClick={() =>
                featuredCircles[0] &&
                navigateContext({ type: "circle", id: featuredCircles[0].id })
              }
              className="min-h-[44px] px-2 -mr-2 text-[12.5px] font-semibold text-[#690719] dark:text-[#D1687A] inline-flex items-center gap-0.5 cursor-pointer hover:underline"
            >
              <span>See all</span>
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {featuredCircles.map((circle, idx) => (
              <button
                key={circle.id}
                type="button"
                onClick={() => navigateContext({ type: "circle", id: circle.id })}
                className="min-w-[205px] min-h-[56px] rounded-[14px] bg-[#FAF8F8] dark:bg-[#120C0E] border border-[#ECE8E8] dark:border-[#261C1F] px-3 py-2.5 flex items-center gap-2.5 text-left shrink-0 cursor-pointer hover:border-[#690719]/40 dark:hover:border-[#3A2B30] transition-colors"
              >
                <div className="flex items-center -space-x-2 shrink-0">
                  <SafeImage
                    src={circle.creatorAvatar}
                    alt={circle.creatorName}
                    className="w-7 h-7 rounded-full object-cover ring-2 ring-[#FAF8F8] dark:ring-[#120C0E]"
                  />
                  <SafeImage
                    src={
                      idx === 0
                        ? HOME_VISUALS.avatarAmara
                        : idx === 1
                          ? HOME_VISUALS.avatarZara
                          : HOME_VISUALS.avatarTobi
                    }
                    alt="Circle member"
                    className="w-7 h-7 rounded-full object-cover ring-2 ring-[#FAF8F8] dark:ring-[#120C0E]"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate">
                    {circle.name}
                  </p>
                  <p className="text-[11px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate tabular-nums">
                    {circle.recentActivity}
                  </p>
                </div>
                <ChevronRight size={14} className="text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0" />
              </button>
            ))}
          </div>
        </section>

        {/* 9. Brand Spotlight Banner (CeraVe) */}
        <section
          aria-label="Brand Spotlight: CeraVe"
          className="relative rounded-[22px] overflow-hidden bg-gradient-to-r from-[#FAF0F2] via-[#F6E4E9] to-[#EAD1D8] dark:from-[#160E10] dark:via-[#120C0E] dark:to-[#0C0708] border border-[#EFE2E5] dark:border-[#261C1F] min-h-[154px] p-5 sm:p-6 flex items-center justify-between gap-4"
        >
          {/* Curved Geometric Backdrop */}
          <svg
            aria-hidden="true"
            viewBox="0 0 260 180"
            className="absolute right-0 top-0 h-full w-[56%] sm:w-[50%] pointer-events-none"
            preserveAspectRatio="none"
          >
            <path
              d="M95,0 C40,55 45,130 5,180 L260,180 L260,0 Z"
              className="fill-[#C899A4]/35 dark:fill-[#221519]/60"
            />
            <path
              d="M165,0 C125,60 135,130 95,180 L260,180 L260,0 Z"
              className="fill-[#7C2135]/45 dark:fill-[#0A0607]/85"
            />
          </svg>

          <div className="relative z-10 max-w-[58%] space-y-1.5">
            <p className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#690719] dark:text-[#D1687A]">
              <Award size={13} />
              <span>Brand Spotlight</span>
            </p>
            <h2 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-[#4A0613] dark:text-[#F5F3F2] leading-none">
              CeraVe
            </h2>
            <p className="text-[11.5px] sm:text-[12.5px] text-[#5B4146] dark:text-[#A8A1A2] leading-snug">
              New responses · Product routines · Real results
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigateContext({ type: "brand", id: "brand-cerave" })}
                className="min-h-[44px] px-4 py-2.5 rounded-full bg-gradient-to-r from-[#6D081B] to-[#4A0410] hover:from-[#801126] hover:to-[#5C0616] dark:from-[#7A0B20] dark:to-[#690719] dark:hover:from-[#8F122A] dark:hover:to-[#7A0B20] text-white dark:text-[#F5F3F2] text-[12px] font-semibold inline-flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
              >
                <span>Explore Brand</span>
                <ArrowRight size={13} strokeWidth={2.2} />
              </button>
            </div>
          </div>

          {/* Right Product Lineup Composition */}
          <div className="relative z-10 flex items-end gap-1.5 pr-1 sm:pr-3 pt-2 shrink-0">
            <div className="w-14 h-24 sm:w-16 sm:h-28 rounded-[10px] overflow-hidden bg-white shadow-md border border-white/80 transform -rotate-2">
              <SafeImage
                src={HOME_VISUALS.cleanserThumb}
                alt="CeraVe Cleanser"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="w-12 h-16 sm:w-14 sm:h-20 rounded-[10px] overflow-hidden bg-white shadow-md border border-white/80">
              <SafeImage
                src={HOME_VISUALS.creamThumb}
                alt="CeraVe Moisturizing Cream"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="w-12 h-20 sm:w-14 sm:h-24 rounded-[10px] overflow-hidden bg-white shadow-md border border-white/80 transform rotate-2">
              <SafeImage
                src={HOME_VISUALS.spfThumb}
                alt="CeraVe Lotion"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* 10. Continuing Social Feed (Moments & Questions below the fold) */}
        {activeCategoryFilter !== "questions" ? (
          <section aria-label="More from Unmask" className="space-y-4">
            {extraFeedItems.length === 0 ? (
              <EmptyState
                title="You are caught up"
                reason="Ask a question or share a quick routine check-in to add to the feed."
                actionLabel="Ask a Question"
                onAction={() => openAskModal()}
              />
            ) : (
              extraFeedItems.map((entry) =>
                entry.type === "moment" ? (
                  <MomentCard key={entry.id} moment={entry.data} />
                ) : (
                  <QuestionCard key={entry.id} question={entry.data} />
                ),
              )
            )}
          </section>
        ) : null}
      </div>

      {/* Desktop Editorial Companion Rail (keeps 1440px viewports rich & balanced) */}
      <aside className="hidden lg:block space-y-4 sticky top-6">
        {activeRitual ? (
          <section className="rounded-[20px] bg-[#FAF8F8] dark:bg-[#120C0E] border border-[#ECE8E8] dark:border-[#261C1F] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] tabular-nums">
                Your Ritual · Day {activeRitual.dayCount}
              </p>
              <button
                type="button"
                onClick={() => setRoute("ritual")}
                className="min-h-[44px] px-2 -mr-2 text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] hover:underline inline-flex items-center cursor-pointer"
              >
                Open
              </button>
            </div>
            <h3 className="text-[16px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
              {activeRitual.title}
            </h3>
            <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums">
              {activeRitual.steps.filter((s) => s.completedToday).length}/
              {activeRitual.steps.length} steps completed today
            </p>
            <button
              type="button"
              onClick={() => setRoute("ritual")}
              className="w-full min-h-[44px] rounded-[12px] bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] text-[13px] font-semibold cursor-pointer transition-colors"
            >
              Continue Ritual
            </button>
          </section>
        ) : null}

        {prompts[0] ? (
          <section className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#ECE8E8] dark:border-[#261C1F] p-4 space-y-2.5">
            <p className="text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] tabular-nums">
              Community Prompt · {prompts[0].participants} sharing
            </p>
            <h3 className="text-[15px] font-semibold text-[#111111] dark:text-[#F5F3F2] leading-snug">
              {prompts[0].title}
            </h3>
            <p className="text-[12.5px] text-[#6B6B6B] dark:text-[#A8A1A2] leading-relaxed">
              {prompts[0].detail}
            </p>
            <button
              type="button"
              onClick={() => {
                joinPrompt(prompts[0].id);
                openMomentComposer("Skin update");
              }}
              className="w-full min-h-[44px] rounded-[12px] border border-[#690719]/30 dark:border-[#2C2023] dark:bg-[#1B1316] text-[#690719] dark:text-[#F5F3F2] text-[12.5px] font-semibold hover:bg-[#FAF0F2] dark:hover:bg-[#241A1D] cursor-pointer transition-colors"
            >
              {prompts[0].ctaLabel}
            </button>
          </section>
        ) : null}

        <section className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#ECE8E8] dark:border-[#261C1F] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
              Popular Products
            </h3>
            <button
              type="button"
              onClick={() => setRoute("discover")}
              className="min-h-[44px] px-2 -mr-2 text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] hover:underline inline-flex items-center cursor-pointer"
            >
              See all
            </button>
          </div>
          <div className="space-y-2.5">
            {CATALOG_PRODUCTS.slice(0, 3).map((product) => (
              <button
                key={product.id}
                type="button"
                onClick={() => navigateContext({ type: "product", id: product.id })}
                className="w-full min-h-[44px] flex items-center gap-3 text-left p-1.5 -mx-1.5 rounded-[12px] hover:bg-[#FAF8F8] dark:hover:bg-[#1B1316] transition-colors cursor-pointer"
              >
                <SafeImage
                  src={product.heroImageUrl}
                  alt={product.name}
                  className="w-11 h-11 rounded-[10px] object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate">
                    {product.name}
                  </p>
                  <p className="text-[11.5px] text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums">
                    {product.brand} · {formatCompactCount(product.activeUsersCount)} using
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      </aside>
    </div>
  );
}
