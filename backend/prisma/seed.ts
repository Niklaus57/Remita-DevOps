import { PaymentStatus, PrismaClient, Role } from '@prisma/client'
import * as bcrypt from 'bcrypt'

const prisma = new PrismaClient()
const ALL = ['dashboard', 'scan', 'reports', 'settings', 'users', 'integrations']
const ROLE_DEFAULTS: Record<Role, string[]> = {
  SUPER_ADMIN: ALL, ADMIN: ALL, SUPERVISOR: ['dashboard', 'scan', 'reports', 'settings'],
  AUDITOR: ['dashboard', 'reports', 'settings'], OPERATOR: ['dashboard', 'scan', 'settings'],
}
// Same accounts as account.md
const users: [string, string, string, string, Role, string][] = [
  ['Babajide', 'Afolabi', 'babajide.afolabi', 'superadmin@remita-verify.org', 'SUPER_ADMIN', 'Rv@Babajide#2025!'],
  ['Miracle', 'Ayandiran', 'miracle.ayandiran', 'admin@remita-verify.org', 'ADMIN', 'Rv@Miracle#2025!'],
  ['Ibrahim', 'Habideen', 'ibrahim.habideen', 'supervisor@remita-verify.org', 'SUPERVISOR', 'Rv@Ibrahim#2025!'],
  ['Mama', 'Nel', 'mama.nel', 'auditor@remita-verify.org', 'AUDITOR', 'Rv@MamaNel#2025!'],
  ['Kolade', 'Rotimi', 'kolade.rotimi', 'operator@remita-verify.org', 'OPERATOR', 'Rv@Kolade#2025!'],
  ['Oba', "O'shea", 'oba.oshea', 'operator2@remita-verify.org', 'OPERATOR', 'Rv@Oba#2025!'],
]

// Same sample payments as the front end's demo data, so scans of the sample RRRs resolve.
const payments: [string, number, string, string, PaymentStatus][] = [
  ['310007781234', 125000, 'Oluwaseun Adebayo', 'Card', 'SUCCESSFUL'],
  ['310007785521', 45500, 'Amina Garba', 'Bank Transfer', 'SUCCESSFUL'],
  ['310007789043', 250000, 'Emeka Nwosu', 'USSD', 'SUCCESSFUL'],
  ['310007792217', 18000, 'Blessing Okafor', 'Bank Branch', 'SUCCESSFUL'],
  ['310007796680', 75000, 'Yakubu Danjuma', 'Card', 'SUCCESSFUL'],
  ['310007801154', 310000, 'Hauwa Bello', 'Bank Transfer', 'SUCCESSFUL'],
  ['310007805398', 9500, 'Segun Alade', 'POS', 'SUCCESSFUL'],
  ['310007809762', 60000, 'Ifeoma Chukwu', 'Card', 'PENDING'],
  ['310007813405', 150000, 'Musa Lawal', 'USSD', 'REFUNDED'],
  ['310007817821', 22500, 'Grace Effiong', 'Bank Branch', 'SUCCESSFUL'],
  ['310007821096', 87000, 'Kelechi Obi', 'Card', 'SUCCESSFUL'],
  ['310007825543', 5000, 'Zainab Sani', 'POS', 'FAILED'],
  ['280280277080', 63450, 'ADEMIJU-ADEROJU FAIZ ADEBOBOLA', 'Card', 'SUCCESSFUL'],
]

async function main() {
  for (const [rrr, amount, payerName, paymentChannel, status] of payments) {
    await prisma.payment.upsert({ where: { rrr }, update: {}, create: { rrr, amount, payerName, paymentChannel, status, paymentDate: new Date() } })
  }
  for (const [firstname, lastname, username, email, role, pw] of users) {
    await prisma.user.upsert({ where: { username }, update: {}, create: { firstname, lastname, username, email, role, permissions: ROLE_DEFAULTS[role], password: await bcrypt.hash(pw, 12) } })
  }
}
main().finally(() => prisma.$disconnect())
