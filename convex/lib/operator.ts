import { sha256Hex } from './auth';

export async function requireOperatorInvitation(invitation: string): Promise<void> {
  const expected = process.env.PITSTOP_OPERATOR_INVITE_HASH;
  if (!expected) {
    throw new Error('Operator invitation is not configured on this deployment.');
  }
  const actual = await sha256Hex(invitation.trim());
  if (actual.length !== expected.length) {
    throw new Error('Operator invitation is invalid.');
  }
  let mismatch = 0;
  for (let i = 0; i < actual.length; i += 1) {
    mismatch |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  if (mismatch !== 0) throw new Error('Operator invitation is invalid.');
}

export async function capabilityMatches(capability: string, hash: string | undefined): Promise<boolean> {
  if (!hash || !capability) return false;
  return (await sha256Hex(capability)) === hash;
}
