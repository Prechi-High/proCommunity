import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  ArrowClockwise,
  ArrowLeft,
  BookmarkSimple,
  CalendarBlank,
  CaretDown,
  ChatCircle,
  DotsThree,
  Drop,
  Heart,
  Leaf,
  Lightbulb,
  ListBullets,
  Plus,
  ShareNetwork,
  ShieldCheck,
  Sparkle,
  Sun,
  Warning,
} from "@/components/icons";
import { MediaFrame } from "@/components/unmask-ui";
import { PersonAvatar } from "@/components/unmask-ui/PersonAvatar";
import { fonts } from "@/constants/theme";
import { routeId } from "@/lib/catalog";
import * as clarity from "@/lib/clarity/api";
import * as living from "@/lib/living/api";
import { searchCommunityProducts } from "@/lib/unmask/communitySearch";
import { exactCommunityMatch } from "@/lib/unmask/productIdentityMatch";
import { getKnownProduct } from "@/lib/products";
import { useAppStore } from "@/lib/store";

const TABS = ["Overview", "Experiences", "Questions", "Routine Ideas", "Related"] as const;
type Tab = (typeof TABS)[number];
const PAGE = "#F3EEE6";
const INK = "#1B1614";
const MUTED = "#6E6560";
const OLIVE = "#5E6A46";
const CARD = "#FFFDFB";
const LINE = "#E6DDD4";

type CardModel = {
  id: string;
  userId: string;
  author: string;
  createdAt: string;
  quote: string;
  skin: string;
  duration: string;
  days: number | null;
  usage: string;
  context: string;
  goal: string;
  caution: boolean;
  photo: string | null;
  helpful: number;
  canVote: boolean;
};

export default function ProductPage() {
  const { id, q } = useLocalSearchParams<{ id: string; q?: string }>();
  const originalId = routeId(id);
  const original = useAppStore((s) => s.knownProducts[originalId]);
  const canonical = useQuery({
    queryKey: ["canonical-community-product", originalId, original?.name, q],
    enabled: !!(original?.name || q) && !originalId.startsWith("demo-"),
    queryFn: async () => {
      const identity = original || { name: q || "", brand: "" };
      return exactCommunityMatch(identity, await searchCommunityProducts(identity.name));
    },
  });
  const pid = canonical.data?.id || originalId;
  const router = useRouter();
  const qc = useQueryClient();
  const uid = useAppStore((s) => s.profile?.id);
  const known = useAppStore((s) => s.knownProducts[pid]) || original;
  const addRecent = useAppStore((s) => s.addRecentProduct);
  const { width } = useWindowDimensions();
  const wide = width >= 840;
  const [tab, setTab] = useState<Tab>("Experiences");
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [skin, setSkin] = useState("Any");
  const [duration, setDuration] = useState("Any");
  const [usage, setUsage] = useState("Any");
  const [context, setContext] = useState("Any");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [localHelpful, setLocalHelpful] = useState<Record<string, number>>({});

  useEffect(() => {
    if (pid) addRecent(pid);
  }, [pid, addRecent]);

  const catalog = useQuery({
    queryKey: ["catalog", pid],
    queryFn: () => living.catalog(pid),
  });
  const experiences = useQuery({
    queryKey: ["product-experiences", pid],
    queryFn: () => clarity.experiences(false, pid),
  });
  const journeyExperiences = useQuery({
    queryKey: ["public-product-experiences", pid],
    queryFn: () => living.experiences({ productId: pid }),
  });
  const questions = useQuery({
    queryKey: ["product-questions", pid],
    queryFn: () => living.questions(pid),
  });
  const following = useQuery({
    queryKey: ["subscriptions", uid],
    queryFn: living.subscriptions,
    enabled: !!uid,
  });
  const timelines = useQuery({
    queryKey: ["product-public-timelines", pid],
    queryFn: async () => {
      const { data, error } = await clarity
        .db()
        .from("unmask_journeys")
        .select("id,user_id,usage_duration,frequency,skin_type,goal,context,status")
        .eq("product_id", pid)
        .eq("visibility", "public")
        .order("updated_at", { ascending: false })
        .limit(12);
      if (error) throw error;
      return data ?? [];
    },
  });
  const related = useQuery({
    queryKey: ["related-products", pid, known?.name, known?.brand],
    queryFn: () => searchCommunityProducts(known?.brand || known?.name || q || ""),
    enabled: !!(known?.name || known?.brand || q),
  });

  const row = catalog.data?.[0];
  const stored = known || getKnownProduct(pid);
  const name = row?.name || stored?.name || canonical.data?.name || q || "This product";
  const brand = row?.brand || stored?.brand || canonical.data?.brand || "";
  const category = row?.category || stored?.category || canonical.data?.category || "Product";
  const image = row?.image_url || stored?.heroImageUrl || canonical.data?.heroImageUrl;
  const description = stored?.description || "";
  const skinLine = skinAudience(description, category);
  const benefits = benefitChips(`${name} ${description}`, category);
  const isFollowing = following.data?.some((s) => s.target_type === "product" && s.target_id === pid);
  const follow = useMutation({
    mutationFn: () => (isFollowing ? living.unfollow("product", pid) : living.follow("product", pid)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["subscriptions"] }),
  });
  const vote = useMutation({
    mutationFn: (experienceId: string) => living.toggleHelpful(experienceId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["public-product-experiences", pid] }),
  });

  const cards = useMemo(() => {
    const fromClarity: CardModel[] = (experiences.data ?? []).map((e) => ({
      id: e.id,
      userId: e.user_id,
      author: e.author_name || "Unmasker",
      createdAt: e.created_at,
      quote: e.body,
      skin: e.skin_type || "Not stated",
      duration: e.duration || "Not stated",
      days: daysFrom(e.duration),
      usage: e.frequency || "Not stated",
      context: e.context || "Not stated",
      goal: meaningful(e.goal) || meaningful(e.outcome) || "",
      caution: isCaution(`${e.body} ${e.outcome || ""} ${e.would_rebuy}`),
      photo: e.photo_path || null,
      helpful: 0,
      canVote: false,
    }));
    const fromJourneys: CardModel[] = (journeyExperiences.data ?? []).map((e) => ({
      id: e.id,
      userId: e.user_id,
      author: e.author_name || "Unmasker",
      createdAt: e.created_at,
      quote: [e.changed, e.unchanged, e.reaction].filter(Boolean).join(" "),
      skin: "Not stated",
      duration: e.claimed_days ? weeksLabel(e.claimed_days) : "Not stated",
      days: e.claimed_days || null,
      usage: e.frequency || "Not stated",
      context: e.context || "Not stated",
      goal: e.trust_explanation || "",
      caution: isCaution(`${e.changed} ${e.reaction || ""}`) || e.would_rebuy === false,
      photo: e.photo_path || null,
      helpful: e.helpful_count || 0,
      canVote: true,
    }));
    const seen = new Set<string>();
    return [...fromJourneys, ...fromClarity].filter((c) => {
      if (!c.quote.trim() || seen.has(c.id)) return false;
      seen.add(c.id);
      return true;
    });
  }, [experiences.data, journeyExperiences.data]);

  const filtered = cards.filter((c) => {
    if (skin !== "Any" && !c.skin.toLowerCase().includes(skin.toLowerCase())) return false;
    if (usage !== "Any" && !c.usage.toLowerCase().includes(usage.toLowerCase())) return false;
    if (context !== "Any" && !c.context.toLowerCase().includes(context.toLowerCase())) return false;
    if (duration === "Under 2 weeks" && (c.days == null || c.days >= 14)) return false;
    if (duration === "2–6 weeks" && (c.days == null || c.days < 14 || c.days > 42)) return false;
    if (duration === "6+ weeks" && (c.days == null || c.days < 42)) return false;
    return true;
  });
  const skinOptions = ["Any", ...unique(cards.map((c) => c.skin))];
  const usageOptions = ["Any", ...unique(cards.map((c) => c.usage))];
  const contextOptions = ["Any", ...unique(cards.map((c) => c.context))];
  const loading = experiences.isLoading || journeyExperiences.isLoading || canonical.isLoading;
  const ask = () => router.push(`/product/${pid}/ask-community` as Href);
  const shareExperience = () =>
    router.push(uid ? (`/contribute?product=${encodeURIComponent(pid)}` as Href) : (`/(auth)/sign-in` as Href));
  const sharePage = () =>
    Share.share({ message: `${name}${brand ? ` by ${brand}` : ""} on Unmask`, title: name }).catch(() => undefined);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: PAGE }} edges={["top"]}>
      <View style={{ flex: 1, width: "100%", maxWidth: wide ? 980 : 760, alignSelf: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 8 }}>
          <IconButton label="Back" onPress={() => router.back()}>
            <ArrowLeft size={22} color={INK} />
          </IconButton>
          <Text style={{ flex: 1, textAlign: "center", fontFamily: "Georgia", fontSize: 28, color: INK, letterSpacing: -0.6 }}>
            unmask<Text style={{ fontSize: 12 }}>®</Text>
          </Text>
          <IconButton
            label={isFollowing ? "Unsave product" : "Save product"}
            onPress={() => (uid ? follow.mutate() : router.push("/(auth)/sign-in" as Href))}
          >
            <Heart size={22} color={INK} weight={isFollowing ? "fill" : "regular"} />
          </IconButton>
          <IconButton label="Share product" onPress={sharePage}>
            <ShareNetwork size={22} color={INK} />
          </IconButton>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 118 }}>
          <View style={{ paddingHorizontal: 18, paddingTop: 6 }}>
            <View style={{ flexDirection: "row", gap: 14, alignItems: "flex-start" }}>
              <View style={{ width: wide ? 132 : 108, height: wide ? 132 : 108, borderRadius: 18, overflow: "hidden", backgroundColor: "#E4F0D8" }}>
                {image ? (
                  <Image source={{ uri: image }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} resizeMode="cover" />
                ) : (
                  <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 8 }}>
                    <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: OLIVE, textAlign: "center" }}>{name}</Text>
                  </View>
                )}
              </View>
              <View style={{ flex: 1, gap: 6, paddingTop: 2 }}>
                <Text style={{ fontFamily: fonts.bold, fontSize: wide ? 28 : 24, lineHeight: wide ? 32 : 28, color: INK, letterSpacing: -0.5 }}>{name}</Text>
                <Text style={{ fontFamily: fonts.regular, fontSize: 14, color: MUTED }}>
                  {category}
                  {skinLine ? `  •  ${skinLine}` : ""}
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
                  {benefits.map((b, i) => (
                    <View key={b} style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: "#E7EFE0" }}>
                      {i === 0 ? <Drop size={13} color={OLIVE} /> : i === 1 ? <Sparkle size={13} color={OLIVE} /> : <ShieldCheck size={13} color={OLIVE} />}
                      <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: "#3E4A30" }}>{b}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 16 }}>
            {TABS.map((item) => {
              const on = item === tab;
              return (
                <Pressable key={item} onPress={() => setTab(item)} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: on ? OLIVE : "transparent" }}>
                  <Text style={{ fontFamily: fonts.semibold, fontSize: 14, color: on ? "#fff" : "#3A332E" }}>{item}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {tab === "Experiences" ? (
            <View style={{ paddingHorizontal: 16, gap: 12 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
                <Text style={{ flex: 1, fontFamily: fonts.bold, fontSize: wide ? 26 : 22, color: INK, letterSpacing: -0.4 }}>Real Experiences from Unmaskers</Text>
                <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: MUTED }}>{filtered.length} experience{filtered.length === 1 ? "" : "s"}</Text>
              </View>
              <Text style={{ fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 21, color: MUTED, marginTop: -6 }}>
                How it’s working for different skin types, routines and contexts.
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                <FilterButton label="Filter" icon onPress={() => setOpenFilter(openFilter === "menu" ? null : "menu")} />
                <FilterButton label={skin === "Any" ? "Skin Type" : skin} open={openFilter === "skin"} onPress={() => setOpenFilter(openFilter === "skin" ? null : "skin")} />
                <FilterButton label={duration === "Any" ? "Duration" : duration} open={openFilter === "duration"} onPress={() => setOpenFilter(openFilter === "duration" ? null : "duration")} />
                <FilterButton label={usage === "Any" ? "Usage" : usage} open={openFilter === "usage"} onPress={() => setOpenFilter(openFilter === "usage" ? null : "usage")} />
                <FilterButton label={context === "Any" ? "Context" : context} open={openFilter === "context"} onPress={() => setOpenFilter(openFilter === "context" ? null : "context")} />
              </ScrollView>
              {openFilter && openFilter !== "menu" ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {(openFilter === "skin" ? skinOptions : openFilter === "duration" ? ["Any", "Under 2 weeks", "2–6 weeks", "6+ weeks"] : openFilter === "usage" ? usageOptions : contextOptions).map((option) => (
                    <Pressable
                      key={option}
                      onPress={() => {
                        if (openFilter === "skin") setSkin(option);
                        if (openFilter === "duration") setDuration(option);
                        if (openFilter === "usage") setUsage(option);
                        if (openFilter === "context") setContext(option);
                        setOpenFilter(null);
                      }}
                      style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: CARD, borderWidth: 1, borderColor: LINE }}
                    >
                      <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: INK }}>{option}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              {loading ? <Text style={{ fontFamily: fonts.regular, color: MUTED, paddingVertical: 20 }}>Loading experiences…</Text> : null}
              {!loading && !filtered.length ? (
                <View style={{ backgroundColor: CARD, borderRadius: 22, padding: 18, borderWidth: 1, borderColor: LINE }}>
                  <Text style={{ fontFamily: fonts.semibold, fontSize: 16, color: INK }}>No experiences match yet.</Text>
                  <Text style={{ fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: MUTED, marginTop: 6 }}>
                    Clear a filter, or be the first to share how this product worked for you.
                  </Text>
                </View>
              ) : null}
              <View style={{ flexDirection: wide ? "row" : "column", flexWrap: "wrap", gap: 12 }}>
                {filtered.map((item) => (
                  <ExperienceCard
                    key={item.id}
                    item={item}
                    wide={wide}
                    saved={savedIds.includes(item.id)}
                    helpful={(localHelpful[item.id] ?? item.helpful)}
                    onSave={() => setSavedIds((ids) => (ids.includes(item.id) ? ids.filter((x) => x !== item.id) : [item.id, ...ids]))}
                    onHelpful={() => {
                      setLocalHelpful((m) => ({ ...m, [item.id]: (m[item.id] ?? item.helpful) + (m[item.id] != null && m[item.id] > item.helpful ? -1 : 1) }));
                      if (item.canVote && uid) vote.mutate(item.id);
                      else if (!uid) router.push("/(auth)/sign-in" as Href);
                    }}
                    onComment={ask}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {tab === "Overview" ? (
            <Panel>
              <Text style={title}>About {name}</Text>
              <Text style={body}>{description || `${brand ? `${brand} ` : ""}${category}. Community context is in Experiences, not a store listing.`}</Text>
              <Meta label="Brand" value={brand || "Not listed"} />
              <Meta label="Category" value={category} />
              <Meta label="Saved" value={isFollowing ? "On your list" : "Not saved"} />
            </Panel>
          ) : null}

          {tab === "Questions" ? (
            <View style={{ paddingHorizontal: 16, gap: 10 }}>
              <Text style={title}>Questions</Text>
              {(questions.data ?? []).length ? (
                questions.data!.map((item) => (
                  <Pressable key={item.id} onPress={ask} style={panel}>
                    <Text style={{ fontFamily: fonts.semibold, fontSize: 15, color: INK }}>{item.author_name || "Unmasker"}</Text>
                    <Text style={{ ...body, marginTop: 6 }}>{item.body}</Text>
                    {item.context ? <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: MUTED, marginTop: 6 }}>{item.context}</Text> : null}
                  </Pressable>
                ))
              ) : (
                <Text style={body}>{questions.isLoading ? "Loading questions…" : "No questions yet. Ask the community before you buy."}</Text>
              )}
            </View>
          ) : null}

          {tab === "Routine Ideas" ? (
            <View style={{ paddingHorizontal: 16, gap: 10 }}>
              <Text style={title}>Routine ideas</Text>
              <Text style={body}>How people are actually using it, from public timelines.</Text>
              {(timelines.data ?? []).length ? (
                timelines.data!.map((t) => (
                  <Pressable key={t.id} onPress={() => router.push(`/journey/${t.id}` as Href)} style={panel}>
                    <Text style={{ fontFamily: fonts.semibold, fontSize: 16, color: INK }}>{[t.usage_duration, t.frequency].filter(Boolean).join(" · ") || "Shared timeline"}</Text>
                    <Text style={{ ...body, marginTop: 6 }}>{[t.skin_type ? `${t.skin_type} skin` : "", t.goal, t.context].filter(Boolean).join(" · ") || "Open the timeline for the full story."}</Text>
                  </Pressable>
                ))
              ) : (
                <Text style={body}>{timelines.isLoading ? "Loading routines…" : "No public routines for this product yet."}</Text>
              )}
            </View>
          ) : null}

          {tab === "Related" ? (
            <View style={{ paddingHorizontal: 16, gap: 10 }}>
              <Text style={title}>Related</Text>
              {(related.data ?? []).filter((p) => p.id !== pid).slice(0, 8).map((p) => (
                <Pressable key={p.id} onPress={() => router.push({ pathname: "/product/[id]", params: { id: p.id, q: p.name } } as Href)} style={{ ...panel, flexDirection: "row", gap: 12, alignItems: "center" }}>
                  <View style={{ width: 64, height: 64, borderRadius: 14, overflow: "hidden" }}>
                    <MediaFrame uri={p.heroImageUrl} label={p.name} ratio={1} corners={false} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: fonts.semibold, fontSize: 15, color: INK }}>{p.name}</Text>
                    <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: MUTED }}>{p.brand} · {p.category}</Text>
                  </View>
                </Pressable>
              ))}
              {!related.isLoading && !(related.data ?? []).filter((p) => p.id !== pid).length ? <Text style={body}>No related products yet.</Text> : null}
            </View>
          ) : null}
        </ScrollView>

        <View style={{ position: "absolute", left: 12, right: 12, bottom: 12, flexDirection: "row", gap: 10 }}>
          <Pressable onPress={ask} style={{ flex: 1, minHeight: 52, borderRadius: 999, borderWidth: 1.5, borderColor: "#2C261F", backgroundColor: "#F7F3EE", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <ChatCircle size={18} color={INK} />
            <Text style={{ fontFamily: fonts.semibold, fontSize: 14.5, color: INK }}>Ask the community</Text>
          </Pressable>
          <Pressable onPress={shareExperience} style={{ flex: 1.15, minHeight: 52, borderRadius: 999, backgroundColor: "#A56B45", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <Plus size={18} color="#fff" />
            <Text style={{ fontFamily: fonts.semibold, fontSize: 14.5, color: "#fff" }}>Share your experience</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

function ExperienceCard({
  item,
  wide,
  saved,
  helpful,
  onSave,
  onHelpful,
  onComment,
}: {
  item: CardModel;
  wide: boolean;
  saved: boolean;
  helpful: number;
  onSave: () => void;
  onHelpful: () => void;
  onComment: () => void;
}) {
  return (
    <View style={{ ...panel, width: wide ? "48.5%" : "100%", gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <PersonAvatar id={item.userId} name={item.author} size={36} />
        <Text style={{ flex: 1, fontFamily: fonts.semibold, fontSize: 14.5, color: INK }}>
          {item.author}  <Text style={{ fontFamily: fonts.regular, color: MUTED }}>•  {ago(item.createdAt)}</Text>
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: item.caution ? "#F8E4D4" : "#E5F0DE" }}>
          {item.caution ? <Warning size={13} color="#A15A32" /> : <Leaf size={13} color="#3E6B34" />}
          <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: item.caution ? "#A15A32" : "#3E6B34" }}>{item.caution ? "Cautionary Experience" : "Positive Experience"}</Text>
        </View>
      </View>
      <Text style={{ fontFamily: fonts.medium, fontSize: 16.5, lineHeight: 24, color: INK, fontStyle: "italic" }}>“{item.quote}”</Text>
      <View style={{ flexDirection: wide ? "row" : "row", gap: 12, flexWrap: "wrap" }}>
        {item.photo ? (
          <View style={{ width: 148, height: 148, borderRadius: 16, overflow: "hidden" }}>
            <MediaFrame uri={item.photo} experiencePath={item.photo} label={item.author} ratio={1} corners={false} play={/\.(mp4|mov|webm)/i.test(item.photo)} />
          </View>
        ) : null}
        <View style={{ flex: 1, minWidth: 180, gap: 8 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            <Fact icon={<Drop size={14} color={MUTED} />} label="Skin Type" value={item.skin} />
            <Fact icon={<CalendarBlank size={14} color={MUTED} />} label="Duration" value={item.duration} />
            <Fact icon={<ArrowClockwise size={14} color={MUTED} />} label="Usage" value={item.usage} />
          </View>
          <Fact icon={<Sun size={14} color={MUTED} />} label="Context" value={item.context} />
          {item.goal ? (
            <View style={{ marginTop: 4, paddingTop: 8, borderTopWidth: 1, borderColor: LINE, flexDirection: "row", gap: 8 }}>
              <Lightbulb size={16} color="#3E6B34" />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: INK }}>{item.caution ? "What I’ll do differently" : "Routine Goal"}</Text>
                <Text style={{ fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: MUTED }}>{item.goal}</Text>
              </View>
            </View>
          ) : null}
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
        <Pressable onPress={onHelpful} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Heart size={18} color={INK} />
          <Text style={{ fontFamily: fonts.medium, fontSize: 14, color: INK }}>{helpful}</Text>
        </Pressable>
        <Pressable onPress={onComment} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <ChatCircle size={18} color={INK} />
        </Pressable>
        <Pressable onPress={onSave}>
          <BookmarkSimple size={18} color={INK} weight={saved ? "fill" : "regular"} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <DotsThree size={20} color={INK} />
      </View>
    </View>
  );
}

function Fact({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 6, alignItems: "flex-start", minWidth: 90 }}>
      {icon}
      <View>
        <Text style={{ fontFamily: fonts.regular, fontSize: 11, color: MUTED }}>{label}</Text>
        <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: INK }}>{value}</Text>
      </View>
    </View>
  );
}

function FilterButton({ label, onPress, icon, open }: { label: string; onPress: () => void; icon?: boolean; open?: boolean }) {
  return (
    <Pressable onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: open ? "#E7E1D6" : "#EFEAE3" }}>
      {icon ? <ListBullets size={15} color={INK} /> : null}
      <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: INK }} numberOfLines={1}>{label}</Text>
      {icon ? null : <CaretDown size={12} color={INK} />}
    </Pressable>
  );
}

function IconButton({ children, onPress, label }: { children: ReactNode; onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
      {children}
    </Pressable>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return <View style={{ paddingHorizontal: 16, gap: 10 }}>{children}</View>;
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ ...panel, flexDirection: "row", justifyContent: "space-between" }}>
      <Text style={{ fontFamily: fonts.regular, color: MUTED }}>{label}</Text>
      <Text style={{ fontFamily: fonts.semibold, color: INK }}>{value}</Text>
    </View>
  );
}

const panel = { backgroundColor: CARD, borderRadius: 22, padding: 14, borderWidth: 1, borderColor: LINE } as const;
const title = { fontFamily: fonts.bold, fontSize: 22, color: INK } as const;
const body = { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: MUTED } as const;

function unique(values: string[]) {
  return [...new Set(values.map((v) => v.trim()).filter((v) => v && v !== "Not stated"))];
}
function daysFrom(value: string) {
  const weeks = /(\d+)\s*week/i.exec(value);
  if (weeks) return Number(weeks[1]) * 7;
  const days = /(\d+)\s*day/i.exec(value);
  if (days) return Number(days[1]);
  const months = /(\d+)\s*month/i.exec(value);
  if (months) return Number(months[1]) * 30;
  return null;
}
function weeksLabel(days: number) {
  if (days < 14) return `${days} days`;
  const weeks = Math.round(days / 7);
  return `${weeks} week${weeks === 1 ? "" : "s"}`;
}
function meaningful(value?: string | null) {
  const text = (value || "").trim();
  return !text || /^not stated$/i.test(text) ? "" : text;
}
function isCaution(text: string) {
  return /irritat|tight|breakout|stripp|worse|didn.?t work|did not work|reaction|bumps|drying|purge|disappoint|very bad|stretch mark|caution|burning|sting/i.test(text);
}
function ago(iso: string) {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "recently";
  const days = Math.max(0, Math.round((Date.now() - then) / 86400000));
  if (days < 1) return "today";
  if (days < 14) return `${days} day${days === 1 ? "" : "s"} ago`;
  const weeks = Math.round(days / 7);
  if (weeks < 8) return `${weeks} week${weeks === 1 ? "" : "s"} ago`;
  const months = Math.round(days / 30);
  return `${months} month${months === 1 ? "" : "s"} ago`;
}
function skinAudience(description: string, category: string) {
  const hit = /for\s+([^.]{0,48}skin)/i.exec(description);
  if (hit) return hit[1].replace(/\s+/g, " ").trim();
  if (/oily/i.test(description) && /normal/i.test(description)) return "For normal to oily skin";
  if (/dry/i.test(description)) return "For dry skin";
  if (/sensitive/i.test(description)) return "For sensitive skin";
  return category ? "" : "";
}
function benefitChips(description: string, category: string) {
  const chips: string[] = [];
  if (category && !/^product$/i.test(category)) chips.push(category.split(/[/,]/)[0].trim());
  else if (/cleanser|wash/i.test(description)) chips.push("Cleanse");
  if (/oil/i.test(description)) chips.push("Remove excess oil");
  if (/barrier/i.test(description)) chips.push("Maintain barrier");
  if (/hydrat|moistur/i.test(description)) chips.push("Hydrate");
  if (/bright/i.test(description)) chips.push("Brighten");
  if (chips.length === 1 && /cleanser|wash/i.test(category)) chips.push("Daily cleanse");
  return [...new Set(chips.map((c) => c.trim()).filter(Boolean))].slice(0, 3);
}
