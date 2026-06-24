import z from "zod";



export const createIncomeValidator=z.object({
    userId:z.string().uuid({message:"invalid user id- must be a valid uuid"}),
    amount:z.coerce.number().positive({message:"amount must be greater than 0"}),
    currency:z.literal("EGP").default("EGP"),
    source:z.enum(["MANUAL","ORDER_PAYMENT","SUBSCRIPTION"]).default("MANUAL"),
}).strict();

export type CreateIncomeValidator=z.infer<typeof createIncomeValidator>;