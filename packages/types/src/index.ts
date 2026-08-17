import { z } from "zod";

export const serviceHealthSchema = z.object({
  status: z.enum(["ok", "unavailable"]),
  service: z.string().min(1),
});

export type ServiceHealth = z.infer<typeof serviceHealthSchema>;
