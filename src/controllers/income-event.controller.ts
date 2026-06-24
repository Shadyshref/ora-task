import { Request, Response } from "express";
import { createIncomeValidator } from "../validator/income-event.validator";
import { createIncomeEventService } from "../services/income-event.service";



export async function createIncomeEventController(req:Request,res:Response) {
    const parsed= await createIncomeValidator.safeParse(req.body);
    if(!parsed.success){
        return res.status(422).json({
            success:false,
            message:"Validation error",
            errors:parsed.error.flatten().fieldErrors
        })
    }

    try {
        const incomeEvent= await createIncomeEventService(parsed.data);
        return res.status(201).json({
            success:true,
            message:"Income event created successfully",
            data:incomeEvent
        })
    } catch (error) {
        if(error instanceof Error){
            if(error.message==="User not found"){
                return res.status(404).json({
                    success:false,
                    message:"User not found",
                    error:error.message
                })
            }
            return res.status(500).json({
                success:false,
                message:"Internal server error",
                error:error.message
            })
        }
        
    }

}