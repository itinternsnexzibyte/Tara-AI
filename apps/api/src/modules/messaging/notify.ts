import { prisma } from "@tara/db";

export async function notify(userIds: string[], title: string, body: string, linkUrl?: string): Promise<void> {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return;
  await prisma.notification.createMany({ data: unique.map((userId) => ({ userId, title, body, linkUrl: linkUrl ?? null })) });
}

/** Tells the lead's owner, or every manager and admin when nobody owns the lead. */
export async function notifyOwner(ownerId: string | null, title: string, body: string, linkUrl?: string): Promise<void> {
  if (ownerId) return notify([ownerId], title, body, linkUrl);
  const managers = await prisma.user.findMany({
    where: { active: true, role: { in: ["SUPER_ADMIN", "ADMIN", "MANAGER"] } },
    select: { id: true },
  });
  return notify(managers.map((m) => m.id), title, body, linkUrl);
}
