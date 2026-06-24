import { deleteCache, getJsonCache, setJsonCache } from "../lib/redis";
import { prisma } from "../config/db";
import { AnalyticsSnapshotType, ReportStatus, ReportType } from "../generated/prisma/enums";
import { addReportRequestedJob } from "../queues/reports.queue";
const REPORT_CACHE_TTL_SECONDS = 60;
export const getReportCacheKey = (reportId) => {
    return `report:${reportId}`;
};
export async function createReportService(payload) {
    const report = await prisma.report.create({
        data: {
            type: ReportType.ANALYTICS,
            status: ReportStatus.PENDING,
            periodStart: payload.periodStart,
            periodEnd: payload.periodEnd,
        }
    });
    await addReportRequestedJob(report.id);
    await deleteCache([getReportCacheKey(report.id)]);
    return report;
}
export async function getReportByIdService(id) {
    const cacheKey = getReportCacheKey(id);
    const cached = await getJsonCache(cacheKey);
    if (cached) {
        return cached;
    }
    const report = await prisma.report.findUnique({
        where: { id },
        select: {
            id: true,
            type: true,
            status: true,
            periodStart: true,
            periodEnd: true,
            fileKey: true,
            fileUrl: true,
            error: true,
            createdAt: true,
            updatedAt: true,
        },
    });
    if (!report) {
        return null;
    }
    const snapshots = await prisma.analyticsSnapshot.findMany({
        where: {
            periodStart: report.periodStart,
            periodEnd: report.periodEnd,
            type: {
                in: [
                    AnalyticsSnapshotType.HOURLY_REGISTRATIONS,
                    AnalyticsSnapshotType.SUMMARY,
                    AnalyticsSnapshotType.INCOME_TIERS,
                ]
            }
        },
        select: {
            type: true,
            payload: true,
            periodStart: true,
            periodEnd: true,
            createdAt: true,
            updatedAt: true,
        }
    });
    const summary = snapshots.find((snapshot) => snapshot.type === AnalyticsSnapshotType.SUMMARY);
    const hourlyRegistrations = snapshots.find((snapshot) => snapshot.type === AnalyticsSnapshotType.HOURLY_REGISTRATIONS);
    const incomeTiers = snapshots.find((snapshot) => snapshot.type === AnalyticsSnapshotType.INCOME_TIERS);
    const result = {
        report,
        snapshots: {
            summary: summary ?? null,
            hourlyRegistrations: hourlyRegistrations ?? [],
            incomeTiers: incomeTiers ?? [],
        }
    };
    await setJsonCache(cacheKey, result, REPORT_CACHE_TTL_SECONDS);
    return result;
}
