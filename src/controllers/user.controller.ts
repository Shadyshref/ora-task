import { Response, Request } from "express";
import { createUserService } from "../services/user.service";
import { createUserValidator } from "../validator/user.validator";
import { Prisma } from "../generated/prisma/client";




export async function createUserController(req:Request,res:Response){
    const result = createUserValidator.safeParse(req.body)
    if(!result.success){
        return res.status(422).json({
            success:false,
            message:'validation error',
            error:result.error.flatten().fieldErrors
            
        })
    }

    try {
        const user = await createUserService(result.data)
        return res.status(201).json({
            success:true,
            message:'user created successfully',
            data:user
        })
    } catch (error) {
       if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'){
        return res.status(409).json({
            success:false,
            message:'email already exists',
            code:" EMAIL_ALREADY_EXISTS"
        })
       }
       return res.status(500).json({
        success:false,
        message:'failed to create user',
        
        })
    }
}