import { useEffect, useRef } from "react";
import { circlePath, parseCirclePath, topCircleView, useCircleViewStore } from "@/store/useCircleViewStore";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useRoutineViewStore } from "@/store/useRoutineViewStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";

const ID = "([0-9a-fA-F-]{36})";

export function replacePath(path: string) {
  if (window.location.pathname !== path) window.history.replaceState(window.history.state, "", path);
}

/** Opens the screen named by the URL on first load. */
function openPath(pathname: string) {
  const navigation = useNavigationStore.getState();
  const routineView = useRoutineViewStore.getState();
  let match: RegExpMatchArray | null;

  const circle = parseCirclePath(pathname);
  if (circle) {
    navigation.pushTabContext({ type: "circle", id: circle.circleId });
    if (circle.view) useCircleViewStore.getState().open(circle.circleId, circle.view);
    return;
  }
  const moment = pathname.match(new RegExp(`^/moment/${ID}/?$`));
  if (moment) {
    navigation.pushTabContext({ type: "moment", id: moment[1] });
    return;
  }
  if (!pathname.startsWith("/my-routine")) return;
  navigation.selectTab("routine");
  if ((match = pathname.match(new RegExp(`^/my-routine/journey/${ID}/?$`)))) {
    navigation.pushTabContext({ type: "journey", id: match[1] });
  } else if ((match = pathname.match(new RegExp(`^/my-routine/routine/${ID}(/progress|/check-in)?/?$`)))) {
    routineView.openRoutine({
      routineId: match[1],
      tab: match[2] === "/progress" ? "progress" : undefined,
      checkIn: match[2] === "/check-in",
    });
  } else if (/^\/my-routine\/(create|circles)\/?$/.test(pathname)) {
    routineView.setCreateEntry({});
    useUnmaskStore.getState().setCreateRoutineModalOpen(true);
  }
}

export function useDeepLinks() {
  const isAuthenticated = useUnmaskStore((s) => s.isAuthenticated);
  const activeTab = useNavigationStore((s) => s.activeTab);
  const context = useNavigationStore((s) => s.tabContextStacks[s.activeTab]);
  const circleStack = useCircleViewStore((s) => s.stack);
  const circleViewId = useCircleViewStore((s) => s.circleId);
  const initialPath = useRef(window.location.pathname);
  const opened = useRef(false);

  useEffect(() => {
    if (opened.current) return;
    const path = initialPath.current;
    const needsAccount = path.startsWith("/my-routine");
    if (needsAccount && !isAuthenticated) return;
    opened.current = true;
    openPath(path);
  }, [isAuthenticated]);

  useEffect(() => {
    if (!opened.current && initialPath.current !== "/") return;
    const top = context[context.length - 1];
    if (top?.type === "circle" && /^[0-9a-f-]{36}$/i.test(top.id)) {
      replacePath(circlePath(top.id, topCircleView(useCircleViewStore.getState(), top.id)));
    }
    else if (top?.type === "journey" && activeTab === "routine") replacePath(`/my-routine/journey/${top.id}`);
    else if (top?.type === "moment" && /^[0-9a-f-]{36}$/i.test(top.id)) replacePath(`/moment/${top.id}`);
    else if (activeTab !== "routine" || top) replacePath("/");
  }, [activeTab, context, circleStack, circleViewId]);
}
