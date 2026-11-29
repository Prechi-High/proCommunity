import { useMemo, useState } from "react";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { Image, Pressable, ScrollView, Share, Text, TextInput, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  AppShell,
  ActionButton,
  ContentSkeleton,
  FilterChips,
  MediaFrame,
  StatusMessage,
} from "@/components/unmask-ui";
import { PersonAvatar } from "@/components/unmask-ui/PersonAvatar";
import {
  ArrowLeft,
  Bell,
  BookmarkSimple,
  Camera,
  CaretDown,
  CaretRight,
  ChatCircle,
  Check,
  DotsThree,
  Drop,
  Eye,
  Heart,
  Lightbulb,
  MagnifyingGlass,
  PencilSimple,
  Play,
  Plus,
  ShareNetwork,
  SlidersHorizontal,
  Sparkle,
  Sun,
  ThumbsUp,
  UsersThree,
} from "@/components/icons";
import { fonts, colors } from "@/constants/theme";
import * as living from "@/lib/living/api";
import * as clarity from "@/lib/clarity/api";
import * as community from "@/lib/community-v2/api";
import { timeAgo } from "@/lib/community";
import { useAppStore } from "@/lib/store";
import { hapticSaved, hapticSelect, hapticTap } from "@/lib/haptics";
import { popularBeautyProducts, searchCommunityProducts, type PopularBeautyProduct } from "@/lib/unmask/communitySearch";
import { isBeautyCatalogItem } from "@/lib/unmask/beautyCatalog";
import { rememberProduct } from "@/lib/products";

const FILTERS = ["All", "Skincare", "Makeup", "Hair", "Body"] as const;
type Filter = (typeof FILTERS)[number];

type FeedRow = {
  id: string;
  kind: "question" | "experience";
  author: string;
  authorId?: string;
  title: string;
  body?: string;
  productId?: string | null;
  productName?: string | null;
  productBrand?: string | null;
  productImage?: string | null;
  skin?: string | null;
  duration?: string | null;
  frequency?: string | null;
  answers?: number;
  helpful?: number;
  views?: number;
  createdAt: string;
  href: string;
};

function productMatches(row: FeedRow, filter: Filter) {
  if (filter === "All") return true;
  const text = `${row.productName || ""} ${row.productBrand || ""}`.toLowerCase();
  return filter === "Skincare"
    ? /skin|cleanser|serum|cream|moistur|spf|lotion|face/.test(text)
    : filter === "Makeup"
      ? /makeup|foundation|concealer|lip|mascara|blush/.test(text)
      : filter === "Hair"
        ? /hair|shampoo|conditioner|scalp/.test(text)
        : /body|deodor|wash|lotion/.test(text);
}

function ProductCard({ row, compact = false }: { row: FeedRow; compact?: boolean }) {
  return (
    <View style={{
      flexDirection: "row",
      gap: 12,
      alignItems: "center",
      padding: 12,
      borderRadius: 18,
      backgroundColor: colors.white,
      borderWidth: 1,
      borderColor: colors.line,
    }}>
      <View style={{ width: compact ? 62 : 82, height: compact ? 62 : 82 }}>
        <MediaFrame uri={row.productImage} label={row.productName || "Product"} ratio={1} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontFamily: fonts.semibold, fontSize: compact ? 15 : 17, color: colors.ink }}>
          {row.productName || "Product"}
        </Text>
        <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: colors.inkSoft }}>
          {row.productBrand || "Beauty"}
        </Text>
      </View>
    </View>
  );
}

export function CommunityHub() {
  const router = useRouter();
  const profile = useAppStore((s) => s.profile);
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");

  const catalog = useQuery({
    queryKey: ["community-catalog"],
    queryFn: () => living.catalog(),
    staleTime: 60_000,
  });
  const questions = useQuery({
    queryKey: ["community-questions"],
    queryFn: () => living.questions(),
    staleTime: 15_000,
  });
  const questionStats = useQuery({
    queryKey: ["community-question-stats", (questions.data || []).map((q) => q.id)],
    queryFn: () => living.questionAnswerStats((questions.data || []).map((q) => q.id)),
    enabled: !!questions.data,
    staleTime: 15_000,
  });
  const experiences = useQuery({
    queryKey: ["community-experiences"],
    queryFn: () => clarity.experiences(false),
    staleTime: 30_000,
  });

  const rows = useMemo<FeedRow[]>(() => {
    const products = new Map((catalog.data || []).map((p) => [p.id, p]));
    const stats = questionStats.data || {};
    const liveQuestions = (questions.data || []).map((q) => {
      const p = q.product_id ? products.get(q.product_id) : undefined;
      const stat = stats[q.id];
      return {
        id: q.id,
        kind: "question" as const,
        author: q.author_name || "Unmasker",
        authorId: q.user_id,
        title: q.body,
        body: q.context || undefined,
        productId: q.product_id,
        productName: p?.name,
        productBrand: p?.brand || undefined,
        productImage: p?.image_url,
        skin: q.skin_type,
        answers: stat?.count || 0,
        helpful: 0,
        views: 0,
        createdAt: q.created_at,
        href: `/question/${q.id}`,
      };
    });

    const liveExperiences = (experiences.data || []).map((e) => ({
      id: e.id,
      kind: "experience" as const,
      author: e.author_name || "Unmasker",
      authorId: e.user_id,
      title: e.body,
      body: e.body,
      productId: e.product_id,
      productName: e.unmask_catalog?.name,
      productBrand: e.unmask_catalog?.brand,
      productImage: e.unmask_catalog?.image_url,
      skin: e.skin_type,
      duration: e.duration,
      frequency: e.frequency,
      helpful: 0,
      createdAt: e.created_at,
      href: `/story/${e.id}`,
    }));

    return [...liveQuestions, ...liveExperiences]
      .filter((r) => productMatches(r, filter))
      .filter((r) => {
        const q = search.trim().toLowerCase();
        return !q || `${r.title} ${r.productName || ""} ${r.productBrand || ""} ${r.author}`.toLowerCase().includes(q);
      })
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  }, [catalog.data, questions.data, questionStats.data, experiences.data, filter, search]);

  const categoryIcon = (name: Filter, active: boolean) => {
    const color = active ? "#FFF" : "#241329";
    if (name === "All") return <UsersThree size={16} color={color} />;
    if (name === "Skincare") return <Drop size={16} color={color} />;
    if (name === "Makeup") return <Sparkle size={16} color={color} />;
    if (name === "Hair") return <UsersThree size={16} color={color} />;
    return <Sun size={16} color={color} />;
  };

  return (
    <AppShell navigation flush scroll={false} ambient="page" hideHeader>
      <View style={{ flex: 1, backgroundColor: "#FEF4F2" }}>
        <View style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Unmask home"
              onPress={() => router.replace("/")}
              style={{ paddingVertical: 4 }}
            >
              <Text style={{ fontFamily: fonts.serifBold, fontSize: 31, color: "#6E183C", letterSpacing: -1.2 }}>
                Unmask
              </Text>
            </Pressable>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Notifications"
                onPress={() => router.push("/notifications")}
                style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
              >
                <View style={{ position: "relative" }}>
                  <Bell size={26} color="#1D1020" />
                  <View style={{ position: "absolute", right: -2, top: -1, width: 8, height: 8, borderRadius: 4, backgroundColor: "#F26C62" }} />
                </View>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Your profile" onPress={() => router.push("/you")}>
                <PersonAvatar id={profile?.id || "you"} name={profile?.displayName || "You"} size={46} />
              </Pressable>
            </View>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginTop: 14 }}>
            <View style={{ width: 78, height: 78, borderRadius: 25, backgroundColor: "#F9DDE3", alignItems: "center", justifyContent: "center" }}>
              <UsersThree size={43} color="#6E183C" weight="regular" />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontFamily: fonts.bold, fontSize: 31, lineHeight: 35, color: "#241329", letterSpacing: -0.8 }}>
                The Community
                <Text style={{ color: "#F07A62" }}> ✦</Text>
              </Text>
              <Text style={{ fontFamily: fonts.regular, fontSize: 16, lineHeight: 21, color: "#5D5360" }}>
                Ask, share and get real answers from Unmaskers who actually use the products.
              </Text>
            </View>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 150, gap: 14 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{
              flex: 1, minHeight: 54, borderRadius: 19, borderWidth: 1, borderColor: "#D9D0D1",
              backgroundColor: "#FFFDFC", flexDirection: "row", alignItems: "center", paddingHorizontal: 16, gap: 10,
            }}>
              <MagnifyingGlass size={23} color="#2B1A2C" />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search questions, products or topics"
                placeholderTextColor="#746B76"
                style={{ flex: 1, fontFamily: fonts.regular, fontSize: 16, color: "#241329" }}
              />
            </View>
            <Pressable
              accessibilityLabel="Filter community"
              style={{ width: 70, minHeight: 54, borderRadius: 19, borderWidth: 1, borderColor: "#D9D0D1", backgroundColor: "#FFFDFC", alignItems: "center", justifyContent: "center" }}
            >
              <SlidersHorizontal size={24} color="#5A163A" />
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9, paddingVertical: 2 }}>
            {FILTERS.map((f) => {
              const active = filter === f;
              return (
                <Pressable
                  key={f}
                  onPress={() => { hapticSelect(); setFilter(f); }}
                  style={{
                    height: 50, paddingHorizontal: 17, borderRadius: 999,
                    backgroundColor: active ? "#71154A" : "#FFFDFC",
                    borderWidth: active ? 0 : 1, borderColor: "#D9D0D1",
                    flexDirection: "row", alignItems: "center", gap: 8,
                  }}
                >
                  {categoryIcon(f, active)}
                  <Text style={{ fontFamily: fonts.semibold, fontSize: 14.5, color: active ? "#FFF" : "#241329" }}>{f}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            onPress={() => { hapticTap(); router.push("/community-ask" as Href); }}
            style={({ pressed }) => ({
              minHeight: 110, borderRadius: 25, paddingHorizontal: 18, paddingVertical: 16,
              backgroundColor: "#A62B72", opacity: pressed ? 0.92 : 1,
              flexDirection: "row", alignItems: "center", gap: 14,
            })}
          >
            <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: "#F8B9CF", alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontFamily: fonts.bold, fontSize: 30, color: "#6B1644" }}>?</Text>
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ fontFamily: fonts.bold, fontSize: 20, lineHeight: 24, color: "#FFF" }}>Ask the community</Text>
              <Text style={{ fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 20, color: "#FFF" }}>
                Have a product question, concern or experience to share?
              </Text>
            </View>
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "#FFF1F5", alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontFamily: fonts.bold, fontSize: 28, color: "#6B1644" }}>→</Text>
            </View>
          </Pressable>

          {questions.isLoading || experiences.isLoading ? <ContentSkeleton rows={2} /> : null}

          {rows.map((row) => {
            const preview = row.kind === "question" ? questionStats.data?.[row.id]?.preview : undefined;
            return (
            <Pressable
              key={`${row.kind}-${row.id}`}
              onPress={() => router.push(row.href as Href)}
              style={({ pressed }) => ({
                borderRadius: 28, backgroundColor: "#FFFBFA", borderWidth: 1, borderColor: "#E7DCDD",
                padding: 14, gap: 12, opacity: pressed ? 0.96 : 1,
              })}
            >
              <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
                <View style={{ width: 108, height: 132, borderRadius: 18, overflow: "hidden", backgroundColor: "#F6E7EE" }}>
                  {row.productImage ? <Image source={{ uri: row.productImage }} style={{ width: "100%", height: "100%" }} resizeMode="cover" /> : <MediaFrame uri={row.productImage} label={row.productName || "Product"} ratio={0.8} corners={false} />}
                </View>
                <View style={{ flex: 1, gap: 8, minWidth: 0 }}>
                  <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                    <Text style={{ flex: 1, fontFamily: fonts.bold, fontSize: 18, lineHeight: 23, color: "#241329" }}>{row.title}</Text>
                    <DotsThree size={20} color="#2B1A2C" weight="bold" />
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <PersonAvatar id={row.authorId || row.author} name={row.author} size={28} />
                    <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: "#241329" }}>{row.author}</Text>
                    <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: "#8A8088" }}>· {timeAgo(row.createdAt)}</Text>
                  </View>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {[row.skin, row.duration, row.frequency].filter(Boolean).map((chip) => (
                      <View key={String(chip)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: "#F6E8F1" }}>
                        <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: "#6E3058" }}>{chip}</Text>
                      </View>
                    ))}
                  </View>
                  {row.kind === "question" ? (
                    <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: "#3C2C3D" }}>
                      {row.answers || 0} answers
                    </Text>
                  ) : null}
                </View>
              </View>

              {preview ? (
                <View style={{ borderRadius: 16, backgroundColor: "#FDECEF", padding: 12, flexDirection: "row", gap: 10 }}>
                  <PersonAvatar id={preview.user_id} name={preview.author_name} size={32} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: "#241329" }}>{preview.author_name} · {timeAgo(preview.created_at)}</Text>
                    <Text numberOfLines={3} style={{ fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19, color: "#3C2C3D" }}>{preview.body}</Text>
                  </View>
                </View>
              ) : null}

              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <Pressable onPress={() => router.push((row.kind === "question" ? `/question/${row.id}?reply=1` : row.href) as Href)} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: "#6E1848", flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <ChatCircle size={15} color="#FFF" />
                  <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: "#FFF" }}>{row.kind === "question" ? "Answer" : "View"}</Text>
                </Pressable>
                {row.kind === "question" ? (
                  <Pressable onPress={() => router.push(row.href as Href)} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: "#2A1C2C", flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: "#241329" }}>View thread</Text>
                    <CaretRight size={14} color="#241329" />
                  </Pressable>
                ) : null}
                <Pressable onPress={() => Share.share({ message: row.title }).catch(() => undefined)} style={{ flexDirection: "row", alignItems: "center", gap: 4, marginLeft: 4 }}>
                  <ShareNetwork size={16} color="#241329" />
                  <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: "#241329" }}>Share</Text>
                </Pressable>
                <View style={{ flex: 1 }} />
                <Heart size={18} color="#E15B6A" />
                <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: "#E15B6A" }}>{row.helpful || 0}</Text>
              </View>
            </Pressable>
            );
          })}

          {!rows.length && !questions.isLoading && !experiences.isLoading ? (
            <StatusMessage title="Nothing here yet." detail="Be the first to ask the community a question." />
          ) : null}
        </ScrollView>
      </View>
    </AppShell>
  );
}

export function CommunityQuestionScreen() {
  const { id, reply } = useLocalSearchParams<{ id: string; reply?: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const profile = useAppStore((s) => s.profile);
  const uid = profile?.id;
  const q = useQuery({ queryKey: ["community-question", id], queryFn: () => living.question(id!), enabled: !!id });
  const product = useQuery({ queryKey: ["community-question-product", q.data?.product_id], queryFn: () => living.catalog(q.data!.product_id!), enabled: !!q.data?.product_id });
  const answers = useQuery({ queryKey: ["community-question-answers", id], queryFn: () => living.answers(id!), enabled: !!id });
  const following = useQuery({ queryKey: ["subscriptions", uid], queryFn: living.subscriptions, enabled: !!uid });
  const isFollowing = !!following.data?.some((s) => s.target_type === "product" && s.target_id === q.data?.product_id);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [answering, setAnswering] = useState(reply === "1");
  const [skin, setSkin] = useState("Dry");
  const [duration, setDuration] = useState("45 days");
  const [frequency, setFrequency] = useState("Every night");
  const [routine, setRoutine] = useState("Night only");
  const [photoUri, setPhotoUri] = useState("");
  const [sortHelpful, setSortHelpful] = useState(true);
  const { width } = useWindowDimensions();
  const pad = width < 390 ? 14 : 18;

  const send = async () => {
    if (!uid) {
      router.push({ pathname: "/(auth)/sign-in", params: { returnTo: `/question/${id}` } } as Href);
      return;
    }
    if (!body.trim() || busy || !id) return;
    setBusy(true); setError("");
    try {
      let attached: string | undefined;
      if (photoUri && q.data?.product_id) {
        const photoPath = await community.uploadPhoto(photoUri);
        const exp = await clarity.saveExperience({
          product_id: q.data.product_id,
          body: body.trim(),
          duration,
          frequency,
          usage_status: "Currently using",
          skin_type: skin,
          visibility: "public",
          photo_path: photoPath,
          goal: "",
          outcome: "Not stated",
          uncertainty: "",
          context: routine,
          acquisition: "Prefer not to say",
          would_rebuy: "Not stated",
        });
        attached = exp.id;
      }
      await living.addAnswer({
        question_id: id,
        body: body.trim(),
        duration,
        context: `${skin}. ${routine}.`,
        acquisition: "not_stated",
        uncertainty: "",
        attached_experience_id: attached || null,
      });
      setBody("");
      await qc.invalidateQueries({ queryKey: ["community-question-answers", id] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Your answer could not be posted.");
    } finally { setBusy(false); }
  };

  const item = product.data?.[0];
  const list = [...(answers.data || [])].sort((a, b) => sortHelpful ? ((b.helpful_count || 0) - (a.helpful_count || 0)) : (+new Date(b.created_at) - +new Date(a.created_at)));
  const helpfulTotal = list.reduce((n, a) => n + (a.helpful_count || 0), 0);
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.85 });
    if (!r.canceled && r.assets[0]?.uri) setPhotoUri(r.assets[0].uri);
  };
  const toggleFollow = async () => {
    if (!uid || !q.data?.product_id) { router.push("/(auth)/sign-in" as Href); return; }
    if (isFollowing) await living.unfollow("product", q.data.product_id);
    else await living.follow("product", q.data.product_id);
    await qc.invalidateQueries({ queryKey: ["subscriptions"] });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#FBF6F3" }} edges={["top"]}>
      <View style={{ flex: 1, width: "100%", maxWidth: 760, alignSelf: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: pad, minHeight: 52 }}>
          <Pressable onPress={() => answering ? setAnswering(false) : router.back()} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: "#F6E8EA", alignItems: "center", justifyContent: "center" }}>
            <ArrowLeft size={20} color="#1A1220" />
          </Pressable>
          <Text style={{ flex: 1, textAlign: "center", fontFamily: fonts.bold, fontSize: 26, color: "#161018", letterSpacing: -0.6 }}>Unmask<Text style={{ color: "#E07A86" }}>*</Text></Text>
          <Pressable style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: "#F6E8EA", alignItems: "center", justifyContent: "center" }}>
            <DotsThree size={22} color="#1A1220" weight="bold" />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: pad, paddingBottom: 36, gap: 14 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {q.isLoading ? <ContentSkeleton rows={4} /> : null}
          {q.data && answering ? (
            <>
              <Text style={{ fontFamily: fonts.bold, fontSize: width < 380 ? 30 : 36, color: "#171018", letterSpacing: -0.8 }}>Share your experience</Text>
              <Text style={{ fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: "#6E656C", marginTop: -6 }}>Answer the question with your real experience and help other Unmaskers make better choices.</Text>
              {item ? (
                <View style={{ flexDirection: "row", gap: 12, alignItems: "center", padding: 12, borderRadius: 22, backgroundColor: "#F7EEF6" }}>
                  <View style={{ width: 84, height: 84, borderRadius: 16, overflow: "hidden", backgroundColor: "#F3D7EA" }}>
                    {item.image_url ? <Image source={{ uri: item.image_url }} style={{ width: "100%", height: "100%" }} /> : null}
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ fontFamily: fonts.bold, fontSize: 17, color: "#171018" }}>{item.name}</Text>
                    <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: "#6E656C" }}>{item.category || "Product"} · {item.brand || "For your routine"}</Text>
                    <View style={{ alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: "#EBD4F0" }}>
                      <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: "#6A3A78" }}>Product in question</Text>
                    </View>
                  </View>
                </View>
              ) : null}
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: "#171018" }}>Your context</Text>
                <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: "#E36A55" }}>Edit context</Text>
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <Choice label="Skin type" value={skin} options={["Dry","Oily","Combination","Normal","Sensitive"]} onChange={setSkin} />
                <Choice label="Duration" value={duration} options={["7 days","21 days","45 days","6 weeks"]} onChange={setDuration} />
                <Choice label="Frequency" value={frequency} options={["Once daily","Every night","2x daily"]} onChange={setFrequency} />
                <Choice label="Routine" value={routine} options={["Morning","Night only","Morning & Evening"]} onChange={setRoutine} />
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: "#171018" }}>Your answer</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Lightbulb size={14} color="#E36A55" />
                  <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: "#E36A55" }}>Tips for a helpful answer</Text>
                </View>
              </View>
              <View style={{ minHeight: 140, borderRadius: 18, borderWidth: 1, borderColor: "#E4DADF", backgroundColor: "#FFF", padding: 14 }}>
                <TextInput value={body} onChangeText={setBody} multiline maxLength={1000} placeholder="Yes. I have dry skin and used it every night…" placeholderTextColor="#8A8088" style={{ minHeight: 100, fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: "#171018", textAlignVertical: "top" }} />
                <Text style={{ alignSelf: "flex-end", fontFamily: fonts.regular, fontSize: 12, color: "#8A8088" }}>{body.length}/1,000</Text>
              </View>
              <View style={{ flexDirection: "row", gap: 10 }}>
                {photoUri ? (
                  <View style={{ width: 88, height: 88, borderRadius: 16, overflow: "hidden" }}>
                    <Image source={{ uri: photoUri }} style={{ width: "100%", height: "100%" }} />
                    <Pressable onPress={() => setPhotoUri("")} style={{ position: "absolute", right: 4, top: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: "#FFF", alignItems: "center", justifyContent: "center" }}><Text>×</Text></Pressable>
                  </View>
                ) : null}
                <Pressable onPress={() => void pick()} style={{ width: 96, height: 96, borderRadius: 16, borderWidth: 1, borderStyle: "dashed", borderColor: "#C9A8D4", alignItems: "center", justifyContent: "center", gap: 4 }}>
                  <Camera size={22} color="#6E3C76" />
                  <Text style={{ fontFamily: fonts.medium, fontSize: 11, color: "#6E3C76", textAlign: "center" }}>Add photo{"\n"}(optional)</Text>
                </Pressable>
              </View>
              {error ? <StatusMessage kind="error" title="Answer not posted" detail={error} /> : null}
              <GradientButton label={busy ? "Posting…" : "Post answer"} disabled={body.trim().length < 2 || busy} onPress={() => void send()} />
            </>
          ) : q.data ? (
            <>
              <View style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: "#F3E4F4" }}>
                <ChatCircle size={14} color="#6A3A78" />
                <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: "#6A3A78" }}>Community Question</Text>
              </View>
              <Text style={{ fontFamily: fonts.bold, fontSize: width < 380 ? 28 : 34, lineHeight: width < 380 ? 34 : 40, color: "#141018", letterSpacing: -0.8 }}>{q.data.body}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <PersonAvatar id={q.data.user_id} name={q.data.author_name} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: "#171018" }}>{q.data.author_name}</Text>
                  <Text style={{ fontFamily: fonts.regular, fontSize: 12.5, color: "#7A7078" }}>{timeAgo(q.data.created_at)}{q.data.skin_type ? ` · in ${q.data.skin_type}` : ""}</Text>
                </View>
                <Pressable onPress={() => void toggleFollow()} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: "#F6E8F1", flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Plus size={14} color="#6A3A78" />
                  <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: "#6A3A78" }}>{isFollowing ? "Following" : "Follow"}</Text>
                </Pressable>
              </View>
              {item ? (
                <Pressable onPress={() => router.push(`/product/${item.id}` as Href)} style={{ flexDirection: "row", gap: 12, alignItems: "center", padding: 12, borderRadius: 22, backgroundColor: "#FFF", borderWidth: 1, borderColor: "#EFE4E6" }}>
                  <View style={{ width: 78, height: 78, borderRadius: 16, overflow: "hidden", backgroundColor: "#F6E7EE" }}>
                    {item.image_url ? <Image source={{ uri: item.image_url }} style={{ width: "100%", height: "100%" }} /> : null}
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: "#171018" }}>{item.name}</Text>
                    <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: "#7A7078" }}>{item.category || "Product"}{item.brand ? ` · ${item.brand}` : ""}</Text>
                    <View style={{ alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: "#E4D5DC" }}>
                      <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: "#3A2A36" }}>View product  →</Text>
                    </View>
                  </View>
                  <BookmarkSimple size={20} color="#241329" />
                </Pressable>
              ) : null}
              {(q.data.skin_type || q.data.context) ? (
                <View style={{ borderRadius: 18, backgroundColor: "#F7EEF8", padding: 12, gap: 8 }}>
                  <Text style={{ fontFamily: fonts.semibold, fontSize: 14, color: "#6A3A78" }}>My context</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {[q.data.skin_type, q.data.context].filter(Boolean).map((x) => (
                      <View key={String(x)} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: "#FFF" }}>
                        <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: "#5C345C" }}>{x}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ fontFamily: fonts.semibold, fontSize: 14, color: "#3A2A36" }}>{list.length} Answers</Text>
                <Text style={{ fontFamily: fonts.semibold, fontSize: 14, color: "#E15B6A" }}>{helpfulTotal} Helpful</Text>
              </View>
              <GradientButton label="Share your experience" onPress={() => setAnswering(true)} />
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontFamily: fonts.bold, fontSize: 22, color: "#171018" }}>Answers ({list.length})</Text>
                <Pressable onPress={() => setSortHelpful((v) => !v)} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: "#F6EEEF", flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: "#3A2A36" }}>{sortHelpful ? "Most helpful" : "Newest"}</Text>
                  <CaretDown size={12} color="#3A2A36" />
                </Pressable>
              </View>
              {list.map((a) => {
                const brandAnswer = Boolean(a.is_brand || a.author_type === "brand");
                return (
                  <View key={a.id} style={{ borderRadius: 22, padding: 14, gap: 8, backgroundColor: brandAnswer ? "#F6EAF8" : "#FFF", borderWidth: 1, borderColor: "#EFE4E6" }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <PersonAvatar id={a.user_id} name={a.author_name} size={40} />
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: "#171018" }}>{a.author_name}</Text>
                          {brandAnswer ? <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: "#E4C4EE" }}><Text style={{ fontFamily: fonts.semibold, fontSize: 11, color: "#6A3A78" }}>Brand Response</Text></View> : <Check size={14} color="#7A4E86" />}
                        </View>
                        <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: "#7A7078" }}>{[a.duration, a.context].filter(Boolean).join(" · ") || timeAgo(a.created_at)}</Text>
                      </View>
                      <View style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: "#F8E3F0", flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <ThumbsUp size={13} color="#6A3A78" />
                        <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: "#6A3A78" }}>Helpful ({a.helpful_count || 0})</Text>
                      </View>
                    </View>
                    <Text style={{ fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: "#241329" }}>{a.body}</Text>
                  </View>
                );
              })}
              {!list.length ? <Text style={{ fontFamily: fonts.regular, color: "#7A7078" }}>No answers yet. Share what happened for you.</Text> : null}
            </>
          ) : null}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}


export function CommunityAskComposer() {
  const router = useRouter();
  const { product: initialProduct, q: initialQuestion } = useLocalSearchParams<{ product?: string; q?: string }>();
  const uid = useAppStore((s) => s.profile?.id);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(initialProduct || "");
  const [body, setBody] = useState(initialQuestion || "");
  const [skin, setSkin] = useState("Combination");
  const [duration, setDuration] = useState("4 weeks");
  const [routine, setRoutine] = useState("Morning & Evening");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const popular = useQuery({
    queryKey: ["community-ask-popular"],
    queryFn: () => popularBeautyProducts(12),
    enabled: !selectedId,
  });
  const lookup = useQuery({
    queryKey: ["community-ask-search", search],
    queryFn: () => searchCommunityProducts(search),
    enabled: !selectedId && search.trim().length > 1,
  });
  const catalog = useQuery({
    queryKey: ["community-ask-selected", selectedId],
    queryFn: () => living.catalog(selectedId),
    enabled: !!selectedId,
  });
  const p = catalog.data?.[0];
  const rows: PopularBeautyProduct[] = (
    search.trim().length > 1 ? lookup.data ?? [] : popular.data ?? []
  ).filter((x) => isBeautyCatalogItem(x.category, x.name, x.brand));

  const submit = async () => {
    if (!uid) {
      router.push({ pathname: "/(auth)/sign-in", params: { returnTo: selectedId ? `/product/${selectedId}/ask-community` : "/community-ask" } } as Href);
      return;
    }
    if (!selectedId || !body.trim() || body.trim().length < 10 || busy) return;
    setBusy(true); setError("");
    try {
      await living.registerProduct({
        id: selectedId,
        name: p?.name || "Product",
        brand: p?.brand || "",
        category: p?.category || "Beauty",
        heroImageUrl: p?.image_url,
      });
      const out = await living.addQuestion({
        product_id: selectedId,
        body: body.trim(),
        context: `Duration: ${duration}. Routine: ${routine}.`,
        skin_type: skin,
        audience: "same_product",
      });
      hapticSaved(out.id);
      router.replace(`/question/${out.id}` as Href);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Your question could not be posted.");
    } finally { setBusy(false); }
  };

  return (
    <AppShell back navigation flush scroll={false} ambient="page" hideHeader>
      <View style={{ flex: 1, backgroundColor: "#FEF4F2" }}>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 140, gap: 16 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 52 }}>
            <Pressable onPress={() => router.back()} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "#F8E9EA", alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 32, lineHeight: 32, color: "#231427" }}>‹</Text>
            </Pressable>
            <Text style={{ fontFamily: fonts.semibold, fontSize: 34, color: "#151019", letterSpacing: -1.5 }}>
              Unmask<Text style={{ color: "#C96B72" }}>*</Text>
            </Text>
            <Pressable accessibilityLabel="More options" style={{ width: 52, height: 52, alignItems: "center", justifyContent: "center" }}>
              <DotsThree size={28} color="#151019" weight="bold" />
            </Pressable>
          </View>

          <View style={{ gap: 5, marginTop: 8 }}>
            <Text style={{ fontFamily: fonts.bold, fontSize: 13, letterSpacing: 2.2, color: "#705277" }}>ASK THE COMMUNITY</Text>
            <Text style={{ fontFamily: fonts.bold, fontSize: 36, lineHeight: 39, color: "#17101A", letterSpacing: -1.2 }}>
              Ask about a product
            </Text>
            <Text style={{ fontFamily: fonts.regular, fontSize: 17, lineHeight: 25, color: "#69616A", maxWidth: 520 }}>
              Get real answers from Unmaskers who’ve used it in their routines.
            </Text>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", minHeight: 62, borderRadius: 31, borderWidth: 1, borderColor: "#D7CDCF", backgroundColor: "#FFFDFC", paddingHorizontal: 18, gap: 11 }}>
            <MagnifyingGlass size={26} color="#28182C" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search for a product, brand, or routine"
              placeholderTextColor="#746B76"
              style={{ flex: 1, fontFamily: fonts.regular, fontSize: 17, color: "#241329" }}
            />
            <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: "#F2DDF0", alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 20, color: "#6E3C76" }}>⌁</Text>
            </View>
          </View>

          {!selectedId ? (
            <View style={{ gap: 10 }}>
              {(search.trim().length > 1 ? lookup.isLoading : popular.isLoading) ? <ContentSkeleton rows={4} /> : null}
              {rows.map((row) => (
                <Pressable
                  key={row.id}
                  onPress={() => {
                    setSelectedId(row.id);
                    rememberProduct({ id: row.id, name: row.name, brand: row.brand || "", category: row.category || "Beauty", heroImageUrl: row.heroImageUrl });
                  }}
                  style={{ flexDirection: "row", gap: 12, alignItems: "center", padding: 12, borderRadius: 20, backgroundColor: "#FFFDFC", borderWidth: 1, borderColor: "#E7DCDD" }}
                >
                  <View style={{ width: 74, height: 74 }}><MediaFrame uri={row.heroImageUrl} label={row.name} ratio={1} /></View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={{ fontFamily: fonts.semibold, fontSize: 16, color: "#241329" }}>{row.name}</Text>
                    <Text style={{ fontFamily: fonts.regular, fontSize: 13.5, color: "#746B76" }}>{row.brand || "Beauty"}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          ) : (
            <>
              {p ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 24, backgroundColor: "#FFF9F8", borderWidth: 1, borderColor: "#E7DCDD" }}>
                  <View style={{ width: 190, height: 120, borderRadius: 18, overflow: "hidden" }}>
                    <MediaFrame uri={p.image_url} label={p.name} ratio={1.58} />
                  </View>
                  <View style={{ flex: 1, gap: 5 }}>
                    <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: "#17101A" }}>{p.name}</Text>
                    <Text style={{ fontFamily: fonts.regular, fontSize: 14.5, color: "#6B626C" }}>{p.category || "Product"} · {p.brand || "Beauty"}</Text>
                    <View style={{ alignSelf: "flex-start", paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, backgroundColor: "#F0E1F0" }}>
                      <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: "#6A4770" }}>✓  Selected product</Text>
                    </View>
                  </View>
                  <Pressable onPress={() => setSelectedId("")} style={{ position: "absolute", right: 14, top: 14, width: 32, height: 32, borderRadius: 16, backgroundColor: "#F8EEED", alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontSize: 23, color: "#4C3A42" }}>×</Text>
                  </Pressable>
                </View>
              ) : <ContentSkeleton rows={2} />}

              <View style={{ gap: 7 }}>
                <Text style={{ fontFamily: fonts.bold, fontSize: 24, color: "#17101A" }}>Your question</Text>
                <View style={{ minHeight: 140, borderWidth: 1, borderColor: "#D5CCCE", borderRadius: 22, backgroundColor: "#FFFDFC", padding: 16 }}>
                  <TextInput
                    value={body}
                    onChangeText={setBody}
                    maxLength={250}
                    multiline
                    placeholder="Has anyone with combination skin used this for more than 4 weeks? How did it affect your skin?"
                    placeholderTextColor="#746B76"
                    style={{ minHeight: 105, fontFamily: fonts.regular, fontSize: 17, lineHeight: 25, color: "#241329", textAlignVertical: "top" }}
                  />
                  <Text style={{ position: "absolute", right: 16, bottom: 12, fontFamily: fonts.regular, fontSize: 12, color: "#746B76" }}>{body.length}/250</Text>
                </View>
              </View>

              <Text style={{ fontFamily: fonts.bold, fontSize: 21, color: "#17101A" }}>
                Add your context <Text style={{ fontFamily: fonts.regular, fontSize: 15, color: "#746B76" }}>(optional)</Text>
              </Text>

              <View style={{ flexDirection: "row", gap: 10 }}>
                {[
                  ["Skin type", skin, ["Dry","Oily","Combination","Normal","Sensitive"]],
                  ["Duration of use", duration, ["1 week","4 weeks","6 weeks","3 months"]],
                  ["Your routine", routine, ["Morning","Evening","Morning & Evening","Night only"]],
                ].map(([label, value, options]) => (
                  <View key={label as string} style={{ flex: 1, padding: 10, borderRadius: 20, backgroundColor: "#F7E8ED", gap: 8 }}>
                    <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: "#3B273C" }}>{label as string}</Text>
                    <FilterChips
                      options={options as string[]}
                      value={value as string}
                      onChange={label === "Skin type" ? setSkin : label === "Duration of use" ? setDuration : setRoutine}
                    />
                  </View>
                ))}
              </View>

              <View style={{ gap: 10 }}>
                <Text style={{ fontFamily: fonts.semibold, fontSize: 18, color: "#5D555E" }}>Add more details <Text style={{ fontFamily: fonts.regular, fontSize: 14 }}>(optional)</Text></Text>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {[
                    ["📷", "Add a photo"],
                    ["▷", "Add a video"],
                    ["☷", "Add to my routine"],
                  ].map(([icon, label]) => (
                    <Pressable key={label} style={{ flex: 1, minHeight: 54, paddingHorizontal: 8, borderRadius: 28, borderWidth: 1, borderColor: "#D7CDCF", backgroundColor: "#FFFDFC", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
                      <Text style={{ fontSize: 17 }}>{icon}</Text>
                      <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: "#2D222F" }}>{label}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {error ? <StatusMessage kind="error" title="Not posted yet" detail={error} /> : null}
              <Pressable
                onPress={() => void submit()}
                disabled={body.trim().length < 10 || busy}
                style={{ minHeight: 74, borderRadius: 38, backgroundColor: body.trim().length >= 10 ? "#ED795E" : "#E7B8AC", alignItems: "center", justifyContent: "center" }}
              >
                <Text style={{ fontFamily: fonts.bold, fontSize: 20, color: "#FFF" }}>{busy ? "Posting…" : "✈  Post question"}</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </View>
    </AppShell>
  );
}

export function CommunityQuestionComposer() {
  const { id, q: initialQuestion } = useLocalSearchParams<{ id: string; q?: string }>();
  const router = useRouter();
  const uid = useAppStore((s) => s.profile?.id);
  const product = useQuery({ queryKey: ["community-question-composer-product", id], queryFn: () => living.catalog(id!), enabled: !!id });
  const p = product.data?.[0];
  const [body, setBody] = useState(initialQuestion || "");
  const [skin, setSkin] = useState("Combination");
  const [duration, setDuration] = useState("4 weeks");
  const [routine, setRoutine] = useState("Morning & Evening");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!uid) {
      router.push({ pathname: "/(auth)/sign-in", params: { returnTo: `/product/${id}/ask-community` } } as Href);
      return;
    }
    if (!id || body.trim().length < 10 || busy) return;
    setBusy(true); setError("");
    try {
      await living.registerProduct({
        id,
        name: p?.name || "Product",
        brand: p?.brand || "",
        category: p?.category || "Beauty",
        heroImageUrl: p?.image_url,
      });
      const out = await living.addQuestion({
        product_id: id,
        body: body.trim(),
        context: `Duration: ${duration}. Routine: ${routine}.`,
        skin_type: skin,
        audience: "same_product",
      });
      hapticSaved(out.id);
      router.replace(`/question/${out.id}` as Href);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Your question could not be posted.");
    } finally { setBusy(false); }
  };

  return (
    <AppShell back navigation title="Ask about a product" subtitle="Get real answers from Unmaskers who’ve used it in their routines.">
      <View style={{ gap: 18 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <MagnifyingGlass size={22} color={colors.brandDeep} />
          <Text style={{ fontFamily: fonts.regular, fontSize: 15, color: colors.inkSoft }}>Search for a product, brand, or routine</Text>
        </View>
        {p ? <ProductCard row={{ id: "p", kind: "question", author: "", title: "", productId: p.id, productName: p.name, productBrand: p.brand || undefined, productImage: p.image_url, createdAt: "", href: "" }} /> : <ContentSkeleton rows={2} />}
        <Text style={{ fontFamily: fonts.bold, fontSize: 24, color: colors.ink }}>Your question</Text>
        <TextInput
          value={body}
          onChangeText={setBody}
          maxLength={250}
          multiline
          placeholder="Has anyone with combination skin used this for more than 4 weeks? How did it affect your skin?"
          placeholderTextColor={colors.inkSoft}
          style={{ minHeight: 150, borderWidth: 1, borderColor: colors.line, borderRadius: 22, padding: 16, fontFamily: fonts.regular, fontSize: 17, lineHeight: 25, color: colors.ink, backgroundColor: colors.white }}
        />
        <Text style={{ alignSelf: "flex-end", fontFamily: fonts.regular, fontSize: 12, color: colors.inkSoft }}>{body.length}/250</Text>
        <Text style={{ fontFamily: fonts.bold, fontSize: 21, color: colors.ink }}>Add your context <Text style={{ fontFamily: fonts.regular, fontSize: 15, color: colors.inkSoft }}>(optional)</Text></Text>
        <View style={{ gap: 12 }}>
          {[
            ["Skin type", skin, ["Dry","Oily","Combination","Normal","Sensitive"]],
            ["Duration of use", duration, ["1 week","4 weeks","6 weeks","3 months"]],
            ["Your routine", routine, ["Morning","Evening","Morning & Evening","Night only"]],
          ].map(([label, value, options]) => (
            <View key={label as string} style={{ padding: 13, borderRadius: 18, backgroundColor: "#F7EDF4", gap: 8 }}>
              <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: colors.ink }}>{label as string}</Text>
              <FilterChips
                options={options as string[]}
                value={value as string}
                onChange={label === "Skin type" ? setSkin : label === "Duration of use" ? setDuration : setRoutine}
              />
            </View>
          ))}
        </View>
        {error ? <StatusMessage kind="error" title="Not posted yet" detail={error} /> : null}
        <ActionButton label="Post question →" pending={busy} disabled={body.trim().length < 10} onPress={() => void submit()} />
      </View>
    </AppShell>
  );
}

export function CommunityExperienceComposer() {
  const { product } = useLocalSearchParams<{ product?: string }>();
  const router = useRouter();
  const uid = useAppStore((s) => s.profile?.id);
  const catalog = useQuery({ queryKey: ["community-experience-product", product], queryFn: () => living.catalog(product!), enabled: !!product });
  const p = catalog.data?.[0];
  const [skin, setSkin] = useState("Combination");
  const [duration, setDuration] = useState("21 days");
  const [frequency, setFrequency] = useState("Once daily");
  const [routine, setRoutine] = useState("Morning");
  const [body, setBody] = useState("");
  const [photoUri, setPhotoUri] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pickPhoto = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.9,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (!r.canceled && r.assets[0]?.uri) setPhotoUri(r.assets[0].uri);
  };

  const submit = async () => {
    if (!uid) {
      router.push({ pathname: "/(auth)/sign-in", params: { returnTo: `/contribute?product=${product}&community=1` } } as Href);
      return;
    }
    if (!product || !body.trim() || busy) return;
    setBusy(true); setError("");
    try {
      const photoPath = photoUri ? await community.uploadPhoto(photoUri) : null;
      const out = await clarity.saveExperience({
        product_id: product,
        body: body.trim(),
        duration,
        frequency,
        usage_status: "Currently using",
        skin_type: skin,
        visibility: "public",
        photo_path: photoPath,
        goal: "",
        outcome: "Not stated",
        uncertainty: "",
        context: routine,
        acquisition: "Prefer not to say",
        would_rebuy: "Not stated",
      });
      hapticSaved(out.id);
      router.replace(`/story/${out.id}` as Href);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Your experience could not be shared.");
    } finally { setBusy(false); }
  };

  return (
    <AppShell back navigation title="My Product Experience" subtitle="Share what happened with this product in your routine. Keep it real, keep the context.">
      <View style={{ gap: 18 }}>
        {catalog.isLoading ? <ContentSkeleton rows={3} /> : null}
        {p ? <ProductCard row={{
          id: "p", kind: "experience", author: "", title: "", productId: p.id,
          productName: p.name, productBrand: p.brand || undefined, productImage: p.image_url, createdAt: "", href: "",
        }} /> : null}

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {[
            ["Skin type", skin, ["Dry","Oily","Combination","Normal","Sensitive"]],
            ["Duration", duration, ["7 days","21 days","45 days","6 weeks"]],
            ["Frequency", frequency, ["Once daily","2x daily","Every night","Every other day"]],
            ["Routine", routine, ["Morning","Evening","Morning & Evening","Night only"]],
          ].map(([label, value, options]) => (
            <View key={label as string} style={{ width: "48%", gap: 6 }}>
              <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: colors.ink }}>{label as string}</Text>
              <FilterChips
                options={options as string[]}
                value={value as string}
                onChange={label === "Skin type" ? setSkin : label === "Duration" ? setDuration : label === "Frequency" ? setFrequency : setRoutine}
              />
            </View>
          ))}
        </View>

        <View style={{ gap: 8 }}>
          <Text style={{ fontFamily: fonts.semibold, fontSize: 22, color: colors.ink }}>What happened?</Text>
          <TextInput
            value={body}
            onChangeText={setBody}
            placeholder="Tell the community what changed, what stayed the same, and what surprised you…"
            placeholderTextColor={colors.inkSoft}
            multiline
            maxLength={1000}
            style={{ minHeight: 180, borderWidth: 1, borderColor: colors.line, borderRadius: 22, padding: 16, fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: colors.ink, backgroundColor: colors.white }}
          />
          <Text style={{ alignSelf: "flex-end", fontFamily: fonts.regular, fontSize: 12, color: colors.inkSoft }}>{body.length}/1,000</Text>
        </View>

        <View style={{ flexDirection: "row", gap: 12 }}>
          <Pressable onPress={() => void pickPhoto()} style={{ flex: 1, minHeight: 116, borderRadius: 20, borderWidth: 1, borderStyle: "dashed", borderColor: colors.brand, alignItems: "center", justifyContent: "center", gap: 8 }}>
            <Camera size={28} color={colors.brand} />
            <Text style={{ fontFamily: fonts.semibold, color: colors.brandDeep }}>{photoUri ? "Change photo" : "Add photo or video"}</Text>
          </Pressable>
          {photoUri ? <MediaFrame uri={photoUri} label="Your experience photo" ratio={1} /> : null}
        </View>

        {error ? <StatusMessage kind="error" title="Not shared yet" detail={error} /> : null}
        <ActionButton label="Share Experience →" pending={busy} disabled={!body.trim()} onPress={() => void submit()} />
      </View>
    </AppShell>
  );
}

export function CommunityExperienceDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const story = useQuery({ queryKey: ["community-experience", id], queryFn: () => community.experience(id!), enabled: !!id });
  const replies = useQuery({ queryKey: ["community-experience-replies", id], queryFn: () => community.entries(id!, "replies"), enabled: !!id });
  const updates = useQuery({ queryKey: ["community-experience-followups", id], queryFn: () => community.entries(id!, "followups"), enabled: !!id });
  const e = story.data;

  return (
    <AppShell back navigation notify title="Product Experience" ambient="socialNight">
      <View style={{ gap: 18 }}>
        {story.isLoading ? <ContentSkeleton rows={5} /> : null}
        {e ? (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <PersonAvatar id={e.user_id} name={e.author_name} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.semibold, fontSize: 16, color: colors.ink }}>{e.author_name}</Text>
                <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: colors.inkSoft }}>{timeAgo(e.created_at)}</Text>
              </View>
              <Pressable><DotsThree size={22} color={colors.inkSoft} weight="bold" /></Pressable>
            </View>
            <View style={{ borderRadius: 24, overflow: "hidden" }}>
              <MediaFrame uri={e.photo_path} experiencePath={e.photo_path} label="Product experience" ratio={1.45} />
            </View>
            <Text style={{ fontFamily: fonts.serifBold, fontSize: 30, lineHeight: 34, color: colors.ink }}>{e.unmask_catalog?.name || "Product"}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {[e.skin_type, e.duration, e.frequency, e.context].filter(Boolean).map((x) => (
                <View key={x} style={{ paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999, backgroundColor: "#F4E7F1" }}>
                  <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: colors.brandDeep }}>{x}</Text>
                </View>
              ))}
            </View>
            <Text style={{ fontFamily: fonts.regular, fontSize: 17, lineHeight: 26, color: colors.ink }}>{e.body}</Text>

            <View style={{ flexDirection: "row", justifyContent: "space-around", paddingVertical: 10 }}>
              <Text style={{ fontFamily: fonts.semibold, color: colors.coral }}>♥ 1.4K</Text>
              <Text style={{ fontFamily: fonts.semibold, color: colors.ink }}>◯ {replies.data?.length || 0}</Text>
              <Text style={{ fontFamily: fonts.semibold, color: colors.ink }}>↗ Share</Text>
              <Text style={{ fontFamily: fonts.semibold, color: colors.ink }}>♡ Save</Text>
            </View>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <ActionButton tone="secondary" label="Ask the Community" onPress={() => router.push(`/community-ask?product=${e.product_id}` as Href)} />
              <ActionButton label="Ask the Brand" onPress={() => router.push(`/community-ask?product=${e.product_id}` as Href)} />
            </View>

            <Text style={{ fontFamily: fonts.semibold, fontSize: 20, color: colors.ink }}>Comments ({replies.data?.length || 0})</Text>
            {replies.data?.map((r) => (
              <View key={r.id} style={{ flexDirection: "row", gap: 10, paddingVertical: 8 }}>
                <PersonAvatar id={r.user_id} name={r.author_name || "Member"} size={36} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ fontFamily: fonts.semibold, color: colors.ink }}>{r.author_name || "Member"}</Text>
                  <Text style={{ fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.ink }}>{r.body}</Text>
                </View>
              </View>
            ))}
            {updates.data?.length ? (
              <View style={{ gap: 8 }}>
                <Text style={{ fontFamily: fonts.semibold, color: colors.ink }}>Journey updates</Text>
                {updates.data.map((u) => <Text key={u.id} style={{ fontFamily: fonts.regular, color: colors.ink }}>{u.body}</Text>)}
              </View>
            ) : null}
          </>
        ) : null}
      </View>
    </AppShell>
  );
}

function Choice({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ width: "48%", minWidth: 140, flexGrow: 1 }}>
      <Pressable onPress={() => setOpen((v) => !v)} style={{ borderRadius: 16, backgroundColor: "#F6EAF3", padding: 10, gap: 4 }}>
        <Text style={{ fontFamily: fonts.medium, fontSize: 11, color: "#6A5070" }}>{label}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#FFF", borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 }}>
          <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: "#241329" }}>{value}</Text>
          <CaretDown size={12} color="#241329" />
        </View>
      </Pressable>
      {open ? options.map((option) => (
        <Pressable key={option} onPress={() => { onChange(option); setOpen(false); }} style={{ paddingVertical: 8, paddingHorizontal: 12 }}>
          <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: "#241329" }}>{option}</Text>
        </Pressable>
      )) : null}
    </View>
  );
}

function GradientButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={{ opacity: disabled ? 0.55 : 1, borderRadius: 999, overflow: "hidden" }}>
      <LinearGradient colors={["#7A2458", "#E36A62"]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ minHeight: 54, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 }}>
        <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: "#FFF" }}>{label}</Text>
        <CaretRight size={16} color="#FFF" />
      </LinearGradient>
    </Pressable>
  );
}

