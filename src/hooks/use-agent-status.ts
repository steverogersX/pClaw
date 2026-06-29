import { useCallback, useState } from "react";

export function useAgentStatus() {
  const [running, setRunning] = useState(false);
  const [checking, setChecking] = useState(false);

  const retry = useCallback(() => {
    setChecking(true);
    window.setTimeout(() => {
      setChecking(false);
      setRunning(true);
    }, 900);
  }, []);

  return { running, checking, retry };
}
