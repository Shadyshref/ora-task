import { Queue } from "bullmq";
import { bullMqConnection } from "../config/redis";
export const ANALYTICS_QUEUE = "analytics";
export const USER_REGISTERED_JOB = "USER_REGISTERED";
export const INCOME_RECORDED_JOB = "INCOME_RECORDED";
export const analyticsQueue = new Queue(ANALYTICS_QUEUE, {
    connection: bullMqConnection,
});
export async function addUserAnalyticJob(userId, createdAt) {
    await analyticsQueue.add(USER_REGISTERED_JOB, {
        userId,
        createdAt: createdAt.toISOString(),
    }, {
        attempts: 3,
        backoff: {
            type: "exponential",
            delay: 1000,
        },
        removeOnComplete: true,
        removeOnFail: {
            count: 100,
        },
    });
}
export async function addIncomeEventAnalyticJob(incomeEventId, userId, amount, currency, source, createdAt) {
    await analyticsQueue.add(INCOME_RECORDED_JOB, {
        incomeEventId,
        userId,
        amount,
        currency,
        source,
        createdAt: createdAt.toISOString(),
    }, {
        attempts: 3,
        backoff: {
            type: "exponential",
            delay: 1000,
        },
        removeOnComplete: true,
        removeOnFail: {
            count: 100,
        },
    });
}
