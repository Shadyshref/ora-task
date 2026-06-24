import z from "zod";




export const createUserValidator=z.object({
    email:z.string().email({message:"Invalid email address"}),
    name:z.string().min(3,{message:"Name must be at least 3 characters long"}),
})


export type CreateUserValidator=z.infer<typeof createUserValidator>;