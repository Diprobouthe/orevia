// Render Cron (or another external scheduler) should POST to /api/scheduled/daily-summary with SCHEDULE_SECRET.
export async function createHeartbeatJob() { return { taskUid: "external-render-cron" }; }
export async function updateHeartbeatJob() { return { taskUid: "external-render-cron" }; }
