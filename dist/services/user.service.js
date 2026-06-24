import { prisma } from "../config/db";
import { addUserAnalyticJob } from "../queues/analytics.queue";
export async function createUserService(payload) {
    const user = await prisma.user.create({
        data: {
            email: payload.email,
            name: payload.name,
        }
    });
    await addUserAnalyticJob(user.id, user.createdAt);
    return user;
}
