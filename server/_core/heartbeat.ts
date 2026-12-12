// Scheduling is managed by an external scheduler, not Manus.
import { TRPCError } from "@trpc/server";
function notConfigured(): never {
  throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Configure an external scheduler for the daily-summary endpoint; no schedule was created." });
}
export async function createHeartbeatJob(_config: unknown, _sessionToken: string): Promise<{ taskUid: string; nextExecutionAt?: string }> { return notConfigured(); }
export async function updateHeartbeatJob(_taskUid: string, _config: unknown, _sessionToken: string): Promise<{ taskUid: string; nextExecutionAt?: string }> { return notConfigured(); }
