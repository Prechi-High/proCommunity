import { useEffect, useRef, useState } from "react";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";

/** Bump a key on every Routine tab visit for cinematic replay. */
export function useRoutineTabEntranceKey(): number {
  const activeTab = useNavigationStore((s) => s.activeTab);
  const routineNavTick = useUnmaskStore((s) => s.routineNavTick);
  const [key, setKey] = useState(1);
  const prevTab = useRef(activeTab);

  useEffect(() => {
    if (activeTab === "routine" && prevTab.current !== "routine") {
      setKey((k) => k + 1);
    }
    prevTab.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === "routine" && routineNavTick > 0) {
      setKey((k) => k + 1);
    }
  }, [routineNavTick, activeTab]);

  return key;
}