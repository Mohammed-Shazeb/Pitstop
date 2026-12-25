import { sha256Hex } from './auth';

export async function requireWorkspace(ctx: { db: any }, credential: string) {
  const credentialHash = await sha256Hex(credential);
  const workspace = await ctx.db
    .query('workspaces')
    .withIndex('by_credential', (q: any) => q.eq('credentialHash', credentialHash))
    .unique();
  if (!workspace) throw new Error('Unknown workspace credential.');
  return workspace;
}
