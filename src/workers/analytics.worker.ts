import { Worker } from "bullmq";
import { bullMqConnection } from "../config/redis";
import {
  ANALYTICS_QUEUE,
  INCOME_RECORDED_JOB,
  USER_REGISTERED_JOB,
  type AnalyticsJob,
} from "../queues/analytics.queue";
import {  refreshIncomeTier, refreshSummarySnapshot, updateHourlyRegistrations } from "../services/analytics.service";
import { connectRedis } from "../config/redis";

await connectRedis();


const analyticsWorker = new Worker<AnalyticsJob>(
  ANALYTICS_QUEUE,
  async (job) => {
    const createdAt = new Date(job.data.createdAt);

    if (Number.isNaN(createdAt.getTime())) {
      throw new Error("Invalid createdAt date");
    }

    if (job.name === USER_REGISTERED_JOB) {
      await updateHourlyRegistrations(createdAt);
      await refreshSummarySnapshot(createdAt);
      return;
    }

    if (job.name === INCOME_RECORDED_JOB) {
      await refreshSummarySnapshot(createdAt);
      await refreshIncomeTier(createdAt);
      return;
    }

    throw new Error(`Invalid job name: ${job.name}`);
  },
  {
    connection: bullMqConnection,
  }
);
analyticsWorker.on("completed",(job)=>{
    console.log(`Analytics job completed: ${job.id}`);
})


analyticsWorker.on("error",(error)=>{
    console.error("Analytics worker error:",error);
})
analyticsWorker.on("failed", (job, error) => {
    console.error("[ANALYTICS_WORKER] job failed:", {
      id: job?.id,
      name: job?.name,
      data: job?.data,
      error: error.message,
    });
  });

