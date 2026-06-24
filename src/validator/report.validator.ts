import z from "zod";

export const createReportValidator = z
  .object({
    periodStart: z.coerce.date(),
    periodEnd: z.coerce.date(),
  })
  .refine((data) => data.periodEnd > data.periodStart, {
    message: "periodEnd must be after periodStart",
    path: ["periodEnd"],
  });

export const reportIdValidator = z.object({
  id: z.string().uuid({ message: "Invalid report id" }),
});

export type CreateReportValidator = z.infer<typeof createReportValidator>;