import { trpc } from "@/lib/trpc";
import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useRef } from "react";
import { useLocation } from "wouter";

type ShelterContextValue = { shelter: { id: number; name: string; slug: string; coverImageUrl: string | null; region: string | null; altitudeMeters: number | null } | null; loading: boolean };
const ShelterContext = createContext<ShelterContextValue>({ shelter: null, loading: true });

export function ShelterProvider({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const queryClient = useQueryClient();
  const shelterSlug = location.match(/^\/shelters\/([^/]+)/)?.[1] ?? "default";
  const previousShelterSlug = useRef(shelterSlug);
  useEffect(() => {
    if (previousShelterSlug.current === shelterSlug) return;
    previousShelterSlug.current = shelterSlug;
    queryClient.resetQueries({ predicate: query => Array.isArray(query.queryKey[0]) && (query.queryKey[0] as unknown as string[])[0] === "refuge" });
  }, [queryClient, shelterSlug]);
  const current = trpc.refuge.public.currentShelter.useQuery();
  return <ShelterContext.Provider value={{ shelter: current.data ?? null, loading: current.isLoading }}>{children}</ShelterContext.Provider>;
}

export function useShelter() { return useContext(ShelterContext); }
