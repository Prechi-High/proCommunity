import { useState } from "react";
import { isUuidId } from "@/lib/circleCompat";
import { AudienceInsightsScreen } from "@/components/creator-studio/AudienceInsightsScreen";
import { CircleManagementScreen } from "@/components/creator-studio/CircleManagementScreen";
import { CircleMembersScreen } from "@/components/creator-studio/CircleMembersScreen";
import { CircleSettingsModal } from "@/components/creator-studio/CircleSettingsModal";
import { CreateCircleModal } from "@/components/creator-studio/CreateCircleModal";
import { CreatorActivityScreen } from "@/components/creator-studio/CreatorActivityScreen";
import { CreatorContentScreen } from "@/components/creator-studio/CreatorContentScreen";
import { CreatorQuestionsScreen } from "@/components/creator-studio/CreatorQuestionsScreen";
import { CreatorStudioBottomNav } from "@/components/creator-studio/CreatorStudioBottomNav";
import { CreatorStudioOverview } from "@/components/creator-studio/CreatorStudioOverview";
import { CircleActivityScreen } from "@/components/circles/CircleActivityScreen";
import { CreateCircleActivityWizard } from "@/components/circles/CreateCircleActivityWizard";
import { PostToCircleScreen } from "@/components/creator-studio/PostToCircleScreen";
import { useCircleViewStore } from "@/store/useCircleViewStore";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { CreatorStudioScreen } from "@/types/unmask";

export function CreatorStudioPage() {
  const currentScreen = useUnmaskStore((s) => s.creatorStudioScreen);
  const setScreen = useUnmaskStore((s) => s.setCreatorStudioScreen);
  const pushScreen = useUnmaskStore((s) => s.pushCreatorScreen);
  const popScreen = useUnmaskStore((s) => s.popCreatorScreen);
  const activeManageCircleId = useUnmaskStore((s) => s.activeManageCircleId) || "";
  const [activeCircleActivityId, setActiveCircleActivityId] = useState<string | null>(null);
  const setActiveManageCircleId = useUnmaskStore((s) => s.setActiveManageCircleId);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);

  const [createCircleModalOpen, setCreateCircleModalOpen] = useState(false);
  const [circleSettingsModalOpen, setCircleSettingsModalOpen] = useState(false);
  const setAppMode = useUnmaskStore((s) => s.setAppMode);

  const openFullManagement = (circleId: string) => {
    useCircleViewStore.getState().reset();
    useCircleViewStore.getState().open(circleId, { kind: "manage", tab: "overview" });
    useNavigationStore.getState().pushTabContext({ type: "circle", id: circleId });
    setAppMode("user");
  };

  const handleSelectCircle = (circleId: string) => {
    setActiveManageCircleId(circleId);
    pushScreen("circle-manage");
  };

  const handleCreateCircleSuccess = (newCircleId: string) => {
    setActiveManageCircleId(newCircleId);
    pushScreen("circle-manage");
  };

  const renderCurrentScreen = () => {
    switch (currentScreen) {
      case "overview":
        return (
          <CreatorStudioOverview
            onCreateCircle={() => setCreateCircleModalOpen(true)}
            onSelectCircle={handleSelectCircle}
            onOpenQuestions={() => pushScreen("questions")}
            onOpenActivity={() => pushScreen("activity")}
            onOpenAudience={() => pushScreen("audience")}
          />
        );
      case "circle-manage":
        return (
          <>
          {isUuidId(activeManageCircleId) ? (
            <button
              type="button"
              onClick={() => openFullManagement(activeManageCircleId)}
              className="mb-3 h-11 w-full rounded-full bg-[#690719] text-[14px] font-semibold text-white"
            >
              Programs, members, insights &amp; media
            </button>
          ) : null}
          <CircleManagementScreen
            circleId={activeManageCircleId}
            onBack={popScreen}
            onPostToCircle={() => pushScreen("post-to-circle")}
            onOpenQuestions={() => pushScreen("questions")}
            onOpenMembers={() => pushScreen("circle-members")}
            onOpenSettings={() => setCircleSettingsModalOpen(true)}
            onCreateActivity={() => pushScreen("circle-create-activity")}
            onOpenActivity={(activityId) => {
              setActiveCircleActivityId(activityId);
              pushScreen("circle-activity");
            }}
          />
          </>
        );
      case "circle-create-activity":
        return activeManageCircleId ? (
          <CreateCircleActivityWizard
            circleId={activeManageCircleId}
            onBack={popScreen}
            onCreated={(activityId) => {
              setActiveCircleActivityId(activityId);
              pushScreen("circle-activity");
            }}
          />
        ) : (
          <CreatorStudioOverview
            onCreateCircle={() => setCreateCircleModalOpen(true)}
            onSelectCircle={handleSelectCircle}
            onOpenQuestions={() => pushScreen("questions")}
            onOpenActivity={() => pushScreen("activity")}
            onOpenAudience={() => pushScreen("audience")}
          />
        );
      case "circle-activity":
        return activeCircleActivityId ? (
          <CircleActivityScreen
            activityId={activeCircleActivityId}
            isCreator
            onBack={popScreen}
          />
        ) : (
          <CreatorStudioOverview
            onCreateCircle={() => setCreateCircleModalOpen(true)}
            onSelectCircle={handleSelectCircle}
            onOpenQuestions={() => pushScreen("questions")}
            onOpenActivity={() => pushScreen("activity")}
            onOpenAudience={() => pushScreen("audience")}
          />
        );
      case "post-to-circle":
        return (
          <PostToCircleScreen
            circleId={activeManageCircleId}
            onBack={popScreen}
            onFinished={() => setScreen("circle-manage")}
          />
        );
      case "audience":
        return <AudienceInsightsScreen onBack={popScreen} />;
      case "circle-members":
        return (
          <CircleMembersScreen
            circleId={activeManageCircleId}
            onBack={popScreen}
          />
        );
      case "questions":
        return <CreatorQuestionsScreen onBack={popScreen} />;
      case "activity":
        return (
          <CreatorActivityScreen
            onBack={popScreen}
            onNavigateItem={(item) => {
              if (item.circleId) {
                setActiveManageCircleId(item.circleId);
                pushScreen("circle-manage");
              } else if (item.questionId) {
                pushScreen("questions");
              }
            }}
          />
        );
      case "content":
        return (
          <CreatorContentScreen
            onBack={popScreen}
            onNewMoment={() => openMomentComposer("Morning routine")}
          />
        );
      default:
        return (
          <CreatorStudioOverview
            onCreateCircle={() => setCreateCircleModalOpen(true)}
            onSelectCircle={handleSelectCircle}
            onOpenQuestions={() => pushScreen("questions")}
            onOpenActivity={() => pushScreen("activity")}
            onOpenAudience={() => pushScreen("audience")}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFBFB] dark:bg-[#0A0607] text-[#22070B] dark:text-[#F5F3F2]">
      {/* Container restricted to mobile frame or tablet/desktop column */}
      <div className="max-w-[480px] sm:max-w-[540px] mx-auto px-4 pt-3">
        {renderCurrentScreen()}
      </div>

      {/* Floating Bottom Nav for Creator Studio */}
      <CreatorStudioBottomNav
        currentScreen={currentScreen}
        onNavigate={(screen: CreatorStudioScreen) => setScreen(screen)}
        onPlusClick={() => pushScreen("post-to-circle")}
      />

      {/* Create Circle Modal */}
      <CreateCircleModal
        open={createCircleModalOpen}
        onClose={() => setCreateCircleModalOpen(false)}
        onCreated={handleCreateCircleSuccess}
      />

      {/* Circle Settings Modal */}
      <CircleSettingsModal
        circleId={activeManageCircleId}
        open={circleSettingsModalOpen}
        onClose={() => setCircleSettingsModalOpen(false)}
      />
    </div>
  );
}
