import { z } from "zod";

export const invitationRoleSchema = z.enum(["ADMIN", "RECRUITER"]);

export const createInvitationSchema = z
  .object({
    invitedUserId: z.uuid(),
    role: invitationRoleSchema,
  })
  .strict();

export const acceptInvitationSchema = z
  .object({
    token: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();

export const updateMemberRoleSchema = z
  .object({
    role: invitationRoleSchema,
  })
  .strict();

export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;

export type MembershipRole = z.infer<typeof invitationRoleSchema>;
