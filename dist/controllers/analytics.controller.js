import { getAllHourlyRegistrationsSnapshots, getLatestHourlyRegistrations, getLatestIncomeTiersSnapshot, getLatestSummarySnapshot } from "../services/analytics.service";
export async function getHourlyRegistrationController(req, res) {
    try {
        const register = await getLatestHourlyRegistrations();
        if (!register) {
            return res.status(404).json({
                success: false,
                message: "no hourly registrations analytics found"
            });
        }
        return res.status(200).json({
            success: true,
            message: "Hourly registrations analytics fetched successfully",
            data: register.payload
        });
    }
    catch (error) {
        if (error instanceof Error) {
            return res.status(500).json({
                success: false,
                message: "Internal server error",
                error: error.message
            });
        }
    }
}
export async function getAllHourlyRegistrationsController(_req, res) {
    try {
        const snapshots = await getAllHourlyRegistrationsSnapshots();
        return res.status(200).json({
            success: true,
            message: "Hourly registrations analytics fetched successfully",
            data: snapshots,
        });
    }
    catch (error) {
        console.error("[ANALYTICS_CONTROLLER] Failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch hourly registrations analytics",
        });
    }
}
export async function getSummaryController(req, res) {
    try {
        const summary = await getLatestSummarySnapshot();
        if (!summary) {
            return res.status(404).json({
                success: false,
                message: "no summary analytics found",
            });
        }
        return res.status(200).json({
            success: true,
            message: "Summary analytics fetched successfully",
            data: summary,
        });
    }
    catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch summary analytics",
        });
    }
}
export async function getIncomeTiersController(req, res) {
    try {
        const incomeTiers = await getLatestIncomeTiersSnapshot();
        if (!incomeTiers) {
            return res.status(404).json({
                success: false,
                message: "no income tiers analytics found",
            });
        }
        return res.status(200).json({
            success: true,
            message: "Income tiers analytics fetched successfully",
            data: incomeTiers,
        });
    }
    catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch income tiers analytics",
        });
    }
}
