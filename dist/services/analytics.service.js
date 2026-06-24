import { deleteCache, getJsonCache, setJsonCache } from "../lib/redis";
import { prisma } from "../config/db";
import { AnalyticsSnapshotType } from "../generated/prisma/client";
const ANALYTICS_CACHE_TTL = 30;
const ANALYTICS_CACHE_KEYS = {
    latestHourlyRegistrations: "analytics:latest:hourly-registrations",
    allHourlyRegistrations: "analytics:all:hourly-registrations",
    latestSummary: "analytics:latest:summary",
    latestIncomeTiers: "analytics:latest:income-tiers",
};
export const getUtcDayRange = (date) => {
    const periodStart = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    const periodEnd = new Date(periodStart);
    periodEnd.setUTCDate(periodEnd.getUTCDate() + 1);
    return { periodStart, periodEnd };
};
export const updateHourlyRegistrations = async (createdAt) => {
    const { periodStart, periodEnd } = getUtcDayRange(createdAt);
    const snapshot = await prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw `SELECT date_trunc('hour',"createdAt") as hour,
        COUNT(*)::bigint as "count"
        FROM "User"
        WHERE "createdAt" >= ${periodStart} AND "createdAt" < ${periodEnd}
        GROUP BY 1
        ORDER BY 1
        `;
        const countByHour = new Map(rows.map((row) => [row.hour.getUTCHours(), Number(row.count)]));
        const hourlyCounts = Array.from({ length: 24 }, (_, hour) => ({
            hour: `${String(hour).padStart(2, '0')}:00`,
            count: countByHour.get(hour) ?? 0
        }));
        const totalRegistration = hourlyCounts.reduce((total, item) => total + item.count, 0);
        return tx.analyticsSnapshot.upsert({
            where: {
                type_periodStart_periodEnd: {
                    type: AnalyticsSnapshotType.HOURLY_REGISTRATIONS,
                    periodStart,
                    periodEnd,
                }
            },
            create: {
                type: AnalyticsSnapshotType.HOURLY_REGISTRATIONS,
                periodStart,
                periodEnd,
                payload: {
                    timezone: 'UTC',
                    totalRegistration: totalRegistration,
                    hourlyCounts,
                }
            },
            update: {
                payload: {
                    timezone: 'UTC',
                    totalRegistration: totalRegistration,
                    hourlyCounts,
                }
            }
        });
    });
    await deleteCache([ANALYTICS_CACHE_KEYS.latestHourlyRegistrations, ANALYTICS_CACHE_KEYS.allHourlyRegistrations]);
    return snapshot;
};
export async function getLatestHourlyRegistrations() {
    const cacheKey = ANALYTICS_CACHE_KEYS.latestHourlyRegistrations;
    const cached = await getJsonCache(cacheKey);
    if (cached)
        return cached;
    const latestRegistration = await prisma.analyticsSnapshot.findFirst({
        where: {
            type: AnalyticsSnapshotType.HOURLY_REGISTRATIONS,
        },
        orderBy: {
            updatedAt: 'desc'
        },
        select: {
            periodStart: true,
            periodEnd: true,
            payload: true,
            updatedAt: true,
        }
    });
    if (latestRegistration) {
        await setJsonCache(cacheKey, latestRegistration, ANALYTICS_CACHE_TTL);
    }
    return latestRegistration;
}
export async function getAllHourlyRegistrationsSnapshots() {
    const cacheKey = ANALYTICS_CACHE_KEYS.allHourlyRegistrations;
    const cached = await getJsonCache(cacheKey);
    if (cached)
        return cached;
    const snapshots = await prisma.analyticsSnapshot.findMany({
        where: {
            type: AnalyticsSnapshotType.HOURLY_REGISTRATIONS,
        },
        orderBy: {
            periodStart: "asc",
        },
        select: {
            type: true,
            periodStart: true,
            periodEnd: true,
            payload: true,
            updatedAt: true,
        },
    });
    await setJsonCache(cacheKey, snapshots, ANALYTICS_CACHE_TTL);
    return snapshots;
}
export async function refreshSummarySnapshot(createdAt) {
    const { periodStart, periodEnd } = getUtcDayRange(createdAt);
    const snapshot = await prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw `
      SELECT
        (
          SELECT COUNT(*)::bigint
          FROM "User"
          WHERE "createdAt" >= ${periodStart}
            AND "createdAt" < ${periodEnd}
        ) AS "totalUsers",
        COALESCE(SUM("amount"), 0) AS "totalIncome",
        COUNT(*)::bigint AS "incomeEventsCount"
      FROM "IncomeEvent"
      WHERE "createdAt" >= ${periodStart}
        AND "createdAt" < ${periodEnd}
    `;
        const row = rows[0];
        const totalUsers = Number(row?.totalUsers ?? 0);
        const totalIncome = Number(row?.totalIncome ?? 0);
        const incomeEventsCount = Number(row?.incomeEventsCount ?? 0);
        const averageIncome = incomeEventsCount > 0 ? totalIncome / incomeEventsCount : 0;
        return tx.analyticsSnapshot.upsert({
            where: {
                type_periodStart_periodEnd: {
                    type: AnalyticsSnapshotType.SUMMARY,
                    periodStart,
                    periodEnd,
                },
            },
            create: {
                type: AnalyticsSnapshotType.SUMMARY,
                periodStart,
                periodEnd,
                payload: {
                    timezone: "UTC",
                    currency: "EGP",
                    totalUsers,
                    totalIncome,
                    incomeEventsCount,
                    averageIncome,
                },
            },
            update: {
                payload: {
                    timezone: "UTC",
                    currency: "EGP",
                    totalUsers,
                    totalIncome,
                    incomeEventsCount,
                    averageIncome,
                },
            },
        });
    });
    await deleteCache([ANALYTICS_CACHE_KEYS.latestSummary]);
    return snapshot;
}
export async function refreshIncomeTier(createdAt) {
    const { periodStart, periodEnd } = getUtcDayRange(createdAt);
    const snapshot = await prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw `
      SELECT
        CASE
          WHEN "amount" >= 0 AND "amount" <= 100 THEN '0-100'
          WHEN "amount" > 100 AND "amount" <= 500 THEN '100.01-500'
          WHEN "amount" > 500 AND "amount" <= 1000 THEN '500.01-1000'
          ELSE '1000+'
        END AS "tier",
        COUNT(*)::bigint AS "count",
        COALESCE(SUM("amount"), 0) AS "totalAmount"
      FROM "IncomeEvent"
      WHERE "createdAt" >= ${periodStart}
        AND "createdAt" < ${periodEnd}
      GROUP BY 1
    `;
        const rowTiers = new Map(rows.map((row) => [
            row.tier,
            {
                count: Number(row.count ?? 0),
                totalAmount: Number(row.totalAmount ?? 0),
            },
        ]));
        const tiers = [
            { key: "0-100", label: "0 to 100 EGP" },
            { key: "100.01-500", label: "100.01 to 500 EGP" },
            { key: "500.01-1000", label: "500.01 to 1000 EGP" },
            { key: "1000+", label: "More than 1000 EGP" },
        ].map((tier) => ({
            label: tier.label,
            count: rowTiers.get(tier.key)?.count ?? 0,
            totalAmount: rowTiers.get(tier.key)?.totalAmount ?? 0,
        }));
        return tx.analyticsSnapshot.upsert({
            where: {
                type_periodStart_periodEnd: {
                    type: AnalyticsSnapshotType.INCOME_TIERS,
                    periodStart,
                    periodEnd,
                },
            },
            create: {
                type: AnalyticsSnapshotType.INCOME_TIERS,
                periodStart,
                periodEnd,
                payload: {
                    timezone: "UTC",
                    currency: "EGP",
                    tiers,
                },
            },
            update: {
                payload: {
                    timezone: "UTC",
                    currency: "EGP",
                    tiers,
                },
            },
        });
    });
    await deleteCache([ANALYTICS_CACHE_KEYS.latestIncomeTiers]);
    return snapshot;
}
export async function getLatestSummarySnapshot() {
    const cacheKey = ANALYTICS_CACHE_KEYS.latestSummary;
    const cached = await getJsonCache(cacheKey);
    if (cached) {
        return cached;
    }
    const summary = await prisma.analyticsSnapshot.findFirst({
        where: {
            type: AnalyticsSnapshotType.SUMMARY,
        },
        orderBy: {
            updatedAt: "desc",
        },
        select: {
            type: true,
            periodStart: true,
            periodEnd: true,
            payload: true,
            updatedAt: true,
        },
    });
    if (summary) {
        await setJsonCache(cacheKey, summary, ANALYTICS_CACHE_TTL);
    }
    return summary;
}
export async function getLatestIncomeTiersSnapshot() {
    const cacheKey = ANALYTICS_CACHE_KEYS.latestIncomeTiers;
    const cached = await getJsonCache(cacheKey);
    if (cached)
        return cached;
    const incomeTiers = await prisma.analyticsSnapshot.findFirst({
        where: {
            type: AnalyticsSnapshotType.INCOME_TIERS,
        },
        orderBy: {
            updatedAt: "desc",
        },
        select: {
            type: true,
            periodStart: true,
            periodEnd: true,
            payload: true,
            updatedAt: true,
        },
    });
    if (incomeTiers) {
        await setJsonCache(cacheKey, incomeTiers, ANALYTICS_CACHE_TTL);
    }
    return incomeTiers;
}
