import { prisma } from "../config/db";
import { User } from "../generated/prisma/client";
import { addUserAnalyticJob } from "../queues/analytics.queue";
import { CreateUserValidator } from "../validator/user.validator";




export async function createUserService(payload:CreateUserValidator):Promise<User>{
    const user= await prisma.user.create({
        
        data:{
            email:payload.email,
            name:payload.name,
        }
    })
    await addUserAnalyticJob(user.id,user.createdAt as Date);

return user;
}