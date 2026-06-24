import { createReportService, getReportByIdService, } from "../services/report.service";
import { createReportValidator, reportIdValidator, } from "../validator/report.validator";
export async function createReportController(req, res) {
    const result = createReportValidator.safeParse(req.body);
    if (!result.success) {
        return res.status(422).json({
            success: false,
            message: "validation error",
            error: result.error.flatten().fieldErrors,
        });
    }
    try {
        const report = await createReportService(result.data);
        return res.status(201).json({
            success: true,
            message: "Report requested successfully",
            data: report,
        });
    }
    catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to request report",
        });
    }
}
export async function getReportController(req, res) {
    const result = reportIdValidator.safeParse(req.params);
    if (!result.success) {
        return res.status(422).json({
            success: false,
            message: "validation error",
            error: result.error.flatten().fieldErrors,
        });
    }
    try {
        const report = await getReportByIdService(result.data.id);
        if (!report) {
            return res.status(404).json({
                success: false,
                message: "Report not found",
            });
        }
        return res.status(200).json({
            success: true,
            message: "Report fetched successfully",
            data: report,
        });
    }
    catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch report",
        });
    }
}
