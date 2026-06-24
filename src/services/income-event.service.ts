import { prisma } from "../config/db";
import { addIncomeEventAnalyticJob } from "../queues/analytics.queue";
import { CreateIncomeValidator } from "../validator/income-event.validator";



export async function createIncomeEventService(payload:CreateIncomeValidator) {
    const user= await prisma.user.findUnique({
        where:{
            id:payload.userId
        }
        
    })
    if(!user){
        throw new Error("User not found");
    }

    const incomeEvent= await prisma.incomeEvent.create({
        data:{
            userId:payload.userId,
            amount:payload.amount,
            currency:payload.currency,
            source:payload.source
        }
    });
    await addIncomeEventAnalyticJob(
        incomeEvent.id,
        incomeEvent.userId,
        Number(incomeEvent.amount),
        incomeEvent.currency,
        incomeEvent.source,
        incomeEvent.createdAt
    )
    return incomeEvent;
}