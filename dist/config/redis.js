import { createClient } from "redis";
import { env } from "./env";
const REDIS_ENABLED = env.REDIS_ENABLED === "true";
const redisUrl = new URL(env.REDIS_URL);
export const bullMqConnection = {
    host: redisUrl.hostname,
    port: Number(redisUrl.port || 6379),
};
export const redisClient = REDIS_ENABLED
    ? createClient({
        url: env.REDIS_URL,
        socket: {
            reconnectStrategy: (retries) => {
                if (retries > 10)
                    return false;
                return Math.min(retries * 100, 3000);
            },
        },
    })
    : null;
export const redisSubClient = REDIS_ENABLED
    ? redisClient.duplicate()
    : null;
let redisReady = false;
export function isRedisReady() {
    return REDIS_ENABLED && redisReady && !!redisClient && redisClient.isOpen;
}
export function getRedisClient() {
    if (!isRedisReady())
        return null;
    return redisClient;
}
export async function connectRedis() {
    if (!REDIS_ENABLED) {
        console.log("[REDIS] Disabled");
        return;
    }
    if (!redisClient || !redisSubClient) {
        console.log("[REDIS] Clients not initialized");
        return;
    }
    if (redisReady)
        return;
    try {
        await Promise.all([
            redisClient.connect(),
            redisSubClient.connect(),
        ]);
        redisReady = true;
        console.log("[REDIS] Connected successfully");
    }
    catch (error) {
        redisReady = false;
        console.error("[REDIS] Failed to connect. Backend will continue without Redis cache.");
        try {
            if (redisClient.isOpen)
                await redisClient.quit();
            if (redisSubClient.isOpen)
                await redisSubClient.quit();
        }
        catch {
            // ignore cleanup errors
        }
    }
}
export async function disconnectRedis() {
    try {
        if (redisClient?.isOpen) {
            await redisClient.quit();
        }
        if (redisSubClient?.isOpen) {
            await redisSubClient.quit();
        }
        redisReady = false;
        console.log("[REDIS] Disconnected");
    }
    catch (error) {
        console.error("[REDIS] Disconnect error:", error);
    }
}
if (REDIS_ENABLED) {
    redisClient?.on("error", (err) => {
        redisReady = false;
        console.error("[REDIS] Client error:", err.message);
    });
    redisSubClient?.on("error", (err) => {
        redisReady = false;
        console.error("[REDIS] Sub-client error:", err.message);
    });
    redisClient?.on("ready", () => {
        redisReady = true;
        console.log("[REDIS] Client ready");
    });
    redisClient?.on("end", () => {
        redisReady = false;
        console.warn("[REDIS] Client connection closed");
    });
}
