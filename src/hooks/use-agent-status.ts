import { useCallback, useEffect, useState } from "react";
import { checkHealth } from "@/lib/screenpipe";

export function useAgentStatus(pollMs = 15000) {
  const [running, setRunning] = useState(false);
  const [checking, setChecking] = useState(false);

  const check = useCallback(async (showChecking = false) => {
    if (showChecking) setChecking(true);
    const { ok } = await checkHealth();
    setRunning(ok);
    if (showChecking) setChecking(false);
    return ok;
  }, []);

  const retry = useCallback(() => check(true), [check]);

  useEffect(() => {
    check();
    const id = setInterval(() => check(), pollMs);
    return () => clearInterval(id);
  }, [check, pollMs]);

  return { running, checking, retry };
}
