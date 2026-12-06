"use client";

import { useEffect, useState } from "react";
import { withBasePath } from "@/lib/paths";

export function usePublicJson<T>(path: string) {
  const [result, setResult] = useState<{
    path: string;
    data?: T;
    failed?: boolean;
  }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    const url = withBasePath(path);
    fetch(url, { signal: request.signal })
      .then((response) => {
        if (!response.ok)
          throw new Error(
            `Could not load ${url}: HTTP ${response.status} ${response.statusText}`,
          );
        return response.json() as Promise<T>;
      })
      .then((data) => {
        if (!request.signal.aborted) setResult({ path, data });
      })
      .catch((error: unknown) => {
        // A request cancelled on unmount or a new path is not a failure.
        if (request.signal.aborted) return;
        // The reader gets a message with "Try again"; the real error (HTTP
        // status, URL, JSON parse error) goes to the console, not away.
        console.error(`usePublicJson: loading ${url} failed`, error);
        setResult({ path, failed: true });
      });
    return () => request.abort();
  }, [path, attempt]);
  const current = result?.path === path ? result : undefined;
  return {
    data: current?.data,
    failed: current?.failed,
    retry: () => {
      setResult(undefined);
      setAttempt(attempt + 1);
    },
  };
}
