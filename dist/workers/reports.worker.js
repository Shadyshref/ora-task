import { Worker } from "bullmq";
import { bullMqConnection, connectRedis } from "../config/redis";
import { prisma } from "../config/db";
import { AnalyticsSnapshotType, ReportStatus, } from "../generated/prisma/client";
import { REPORT_REQUESTED_JOB, REPORTS_QUEUE, } from "../queues/reports.queue";
import { generateAnalyticsReportPdf } from "../services/pdf-report.service";
import { deleteCache } from "../lib/redis";
import { getReportCacheKey } from "../services/report.service";
await connectRedis();
const requiredSnapshotTypes = [
    AnalyticsSnapshotType.SUMMARY,
    AnalyticsSnapshotType.HOURLY_REGISTRATIONS,
    AnalyticsSnapshotType.INCOME_TIERS,
];
const reportsWorker = new Worker(REPORTS_QUEUE, async (job) => {
    if (job.name !== REPORT_REQUESTED_JOB) {
        throw new Error(`Invalid job name: ${job.name}`);
    }
    const report = await prisma.report.findUnique({
        where: { id: job.data.reportId },
    });
    if (!report) {
        throw new Error(`Report not found: ${job.data.reportId}`);
    }
    await prisma.report.update({
        where: { id: report.id },
        data: {
            status: ReportStatus.PROCESSING,
            error: null,
        },
    });
    await deleteCache([getReportCacheKey(report.id)]);
    try {
        const snapshots = await prisma.analyticsSnapshot.findMany({
            where: {
                type: {
                    in: requiredSnapshotTypes,
                },
                periodStart: report.periodStart,
                periodEnd: report.periodEnd,
            },
            select: {
                type: true,
                payload: true,
                updatedAt: true,
            },
        });
        const foundTypes = new Set(snapshots.map((snapshot) => snapshot.type));
        const missingTypes = requiredSnapshotTypes.filter((type) => !foundTypes.has(type));
        if (missingTypes.length > 0) {
            await prisma.report.update({
                where: { id: report.id },
                data: {
                    status: ReportStatus.FAILED,
                    error: `Missing analytics snapshots: ${missingTypes.join(", ")}`,
                },
            });
            await deleteCache([getReportCacheKey(report.id)]);
            return;
        }
        const summary = snapshots.find((snapshot) => snapshot.type === AnalyticsSnapshotType.SUMMARY);
        const hourlyRegistrations = snapshots.find((snapshot) => snapshot.type === AnalyticsSnapshotType.HOURLY_REGISTRATIONS);
        const incomeTiers = snapshots.find((snapshot) => snapshot.type === AnalyticsSnapshotType.INCOME_TIERS);
        if (!summary || !hourlyRegistrations || !incomeTiers) {
            throw new Error("Required analytics snapshots are missing");
        }
        const generatedPdf = await generateAnalyticsReportPdf({
            reportInfo: {
                id: report.id,
                periodStart: report.periodStart,
                periodEnd: report.periodEnd,
            },
            summary,
            hourlyRegistrations,
            incomeTiers,
        });
        await prisma.report.update({
            where: { id: report.id },
            data: {
                status: ReportStatus.COMPLETED,
                error: null,
                fileKey: generatedPdf.fileKey,
                fileUrl: null,
            },
        });
        await deleteCache([getReportCacheKey(report.id)]);
    }
    catch (error) {
        await prisma.report.update({
            where: { id: report.id },
            data: {
                status: ReportStatus.FAILED,
                error: error instanceof Error ? error.message : "Unknown report error",
            },
        });
        await deleteCache([getReportCacheKey(report.id)]);
        throw error;
    }
}, {
    connection: bullMqConnection,
});
reportsWorker.on("completed", (job) => {
    console.log(`[REPORTS_WORKER] Job completed: ${job.id}`);
});
reportsWorker.on("failed", (job, error) => {
    console.error("[REPORTS_WORKER] Job failed:", {
        id: job?.id,
        name: job?.name,
        data: job?.data,
        error: error.message,
    });
});
