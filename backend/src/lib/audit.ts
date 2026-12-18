import { prisma } from './prisma';

export async function logAudit(username: string | undefined, action: string, detail?: string) {
  await prisma.auditLog.create({
    data: {
      username: username || 'system',
      action,
      detail: detail ? detail.slice(0, 1000) : null,
    },
  });
}
