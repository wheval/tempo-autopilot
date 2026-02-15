"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import type { AgentState, AgentDecision } from "../lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export function useAgentState(pollInterval = 2000) {
  const [state, setState] = useState<AgentState | null>(null);
  const [decisions, setDecisions] = useState<AgentDecision[]>([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchState = useCallback(async () => {
    try {
      const [stateRes, decisionsRes] = await Promise.all([
        fetch(`${API_BASE}/api/state`),
        fetch(`${API_BASE}/api/decisions?limit=30`),
      ]);

      if (!stateRes.ok) throw new Error(`State fetch failed: ${stateRes.status}`);

      const stateData = await stateRes.json();
      setState(stateData);
      setConnected(true);
      setError(null);

      if (decisionsRes.ok) {
        const decisionsData = await decisionsRes.json();
        setDecisions(decisionsData);
      }
    } catch (err) {
      setConnected(false);
      setError(err instanceof Error ? err.message : "Connection failed");
    }
  }, []);

  const pause = useCallback(async () => {
    try {
      await fetch(`${API_BASE}/api/pause`, { method: "POST" });
      await fetchState();
    } catch (err) {
      setError("Failed to pause agent");
    }
  }, [fetchState]);

  const resume = useCallback(async () => {
    try {
      await fetch(`${API_BASE}/api/resume`, { method: "POST" });
      await fetchState();
    } catch (err) {
      setError("Failed to resume agent");
    }
  }, [fetchState]);

  useEffect(() => {
    fetchState();
    intervalRef.current = setInterval(fetchState, pollInterval);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [fetchState, pollInterval]);

  return { state, decisions, connected, error, pause, resume, refetch: fetchState };
}
