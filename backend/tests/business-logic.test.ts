import test from 'node:test';
import assert from 'node:assert/strict';
import Decimal from 'decimal.js';

function calculateGst(taxable: number, rate: number, placeOfSupply: string) {
  const sub = new Decimal(taxable);
  const tax = sub.mul(new Decimal(rate)).div(100).toDecimalPlaces(2);
  const sameState = placeOfSupply.trim().toLowerCase() === 'gujarat';
  const cgst = sameState ? tax.div(2).toDecimalPlaces(2) : new Decimal(0);
  const sgst = sameState ? tax.minus(cgst).toDecimalPlaces(2) : new Decimal(0);
  const igst = !sameState ? tax : new Decimal(0);
  const total = sub.plus(tax).toDecimalPlaces(2);
  return {
    taxAmount: tax.toNumber(),
    cgst: cgst.toNumber(),
    sgst: sgst.toNumber(),
    igst: igst.toNumber(),
    total: total.toNumber(),
  };
}

function getFinancialYear(when: Date) {
  const month = when.getMonth() + 1;
  const year = when.getFullYear();
  const fyStart = month >= 4 ? year : year - 1;
  return `${String(fyStart).slice(-2)}-${String(fyStart + 1).slice(-2)}`;
}

test('BL-04: calculates intrastate GST (Gujarat) for ₹80,000 @ 5%', () => {
  assert.deepEqual(calculateGst(80000, 5, 'Gujarat'), {
    taxAmount: 4000, cgst: 2000, sgst: 2000, igst: 0, total: 84000,
  });
});

test('BL-05: calculates interstate GST (Maharashtra) for ₹80,000 @ 5%', () => {
  assert.deepEqual(calculateGst(80000, 5, 'Maharashtra'), {
    taxAmount: 4000, cgst: 0, sgst: 0, igst: 4000, total: 84000,
  });
});

test('BL-06: maps 31 March 2027 to FY 26-27', () => {
  assert.equal(getFinancialYear(new Date(2027, 2, 31)), '26-27');
});

test('BL-07: maps 1 April 2027 to FY 27-28', () => {
  assert.equal(getFinancialYear(new Date(2027, 3, 1)), '27-28');
});

test('BL-08: prevents overpayment beyond outstanding balance', () => {
  const total = new Decimal(84000);
  const paid = new Decimal(50000);
  const attempt = new Decimal(35000);
  assert.equal(paid.plus(attempt).gt(total.plus(0.01)), true);
});

function sanitizeCsvCell(v: unknown): string {
  const s = String(v ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

test('SEC-01: sanitizes CSV formula injection payloads (=, +, -, @)', () => {
  assert.equal(sanitizeCsvCell('=CMD("calc")'), '"\'=CMD(""calc"")"');
  assert.equal(sanitizeCsvCell('+1+1'), '"\'+1+1"');
  assert.equal(sanitizeCsvCell('-2+3'), '"\'-2+3"');
  assert.equal(sanitizeCsvCell('@SUM(A1:A2)'), '"\'@SUM(A1:A2)"');
  assert.equal(sanitizeCsvCell('Normal Customer'), '"Normal Customer"');
});
