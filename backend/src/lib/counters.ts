import { Prisma } from '@prisma/client';

export async function nextDocumentNo(
  tx: Prisma.TransactionClient,
  prefix: string,
  when: Date = new Date()
): Promise<string> {
  const month = when.getMonth() + 1;
  const year = when.getFullYear();
  const fyStart = month >= 4 ? year : year - 1;
  const fy = `${String(fyStart).slice(-2)}-${String(fyStart + 1).slice(-2)}`;
  const key = `${prefix}-${fy}`;

  const counter = await tx.counter.upsert({
    where: { prefix: key },
    update: { value: { increment: 1 } },
    create: { prefix: key, value: 1 },
  });

  const pad = prefix === 'SSE' ? 3 : 4;
  return `${prefix}/${fy}/${String(counter.value).padStart(pad, '0')}`;
}
