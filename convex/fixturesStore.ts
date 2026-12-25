import { v } from 'convex/values';
import { internalMutation, internalQuery } from './_generated/server';
import { capabilityMatches } from './lib/operator';

function publicCart(cart: {
  cartRef: string;
  phase: string;
  shipping: 'standard' | 'express';
  desk?: 'Dock A' | 'Dock B' | 'Dock C';
  checkCode?: string;
  approved: boolean;
  reviewReached: boolean;
  lotId: string;
}) {
  return {
    cartRef: cart.cartRef,
    phase: cart.phase,
    shipping: cart.shipping,
    desk: cart.desk ?? null,
    checkCode: cart.checkCode ?? null,
    approved: cart.approved,
    reviewReached: cart.reviewReached,
    lotId: cart.lotId,
  };
}

function randomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

async function loadAuthorizedCart(
  ctx: { db: any },
  runId: string,
  capability: string,
  supplier: 'Northstar' | 'Paperline' | 'Stockroom' = 'Paperline',
) {
  const cart = await ctx.db
    .query('fixtureCarts')
    .withIndex('by_run_supplier', (q: any) => q.eq('runId', runId).eq('supplier', supplier))
    .unique();
  if (!cart) throw new Error('Cart not found');
  if (!(await capabilityMatches(capability, cart.capabilityHash))) {
    throw new Error('Fixture capability is missing or expired.');
  }
  return cart;
}

export const getCart = internalQuery({
  args: { runId: v.string(), capability: v.string(), supplier: v.optional(v.union(v.literal('Northstar'), v.literal('Paperline'), v.literal('Stockroom'))) },
  handler: async (ctx, args) => {
    try {
      const cart = await loadAuthorizedCart(ctx, args.runId, args.capability, args.supplier ?? 'Paperline');
      return publicCart(cart);
    } catch {
      return null;
    }
  },
});

export const setShipping = internalMutation({
  args: {
    runId: v.string(),
    capability: v.string(),
    shipping: v.union(v.literal('standard'), v.literal('express')),
  },
  handler: async (ctx, args) => {
    const cart = await loadAuthorizedCart(ctx, args.runId, args.capability);
    if (cart.phase !== 'human_controlling') {
      throw new Error('Shipping can only be changed while a human operator holds the wheel.');
    }
    await ctx.db.patch(cart._id, { shipping: args.shipping, updatedAt: Date.now() });
    return publicCart({ ...cart, shipping: args.shipping });
  },
});

export const setDesk = internalMutation({
  args: {
    runId: v.string(),
    capability: v.string(),
    desk: v.union(v.literal('Dock A'), v.literal('Dock B'), v.literal('Dock C')),
  },
  handler: async (ctx, args) => {
    const cart = await loadAuthorizedCart(ctx, args.runId, args.capability);
    if (cart.phase !== 'human_controlling') {
      throw new Error('Receiving desk can only be chosen while a human operator holds the wheel.');
    }
    const checkCode = cart.desk === args.desk && cart.checkCode ? cart.checkCode : randomCode();
    await ctx.db.patch(cart._id, { desk: args.desk, checkCode, updatedAt: Date.now() });
    return publicCart({ ...cart, desk: args.desk, checkCode });
  },
});

export const reachReview = internalMutation({
  args: { runId: v.string(), capability: v.string() },
  handler: async (ctx, args) => {
    const cart = await loadAuthorizedCart(ctx, args.runId, args.capability);
    if (!cart.approved) throw new Error('Review is blocked until the shipping decision is approved.');
    if (cart.phase !== 'returning_control' && cart.phase !== 'resumed') {
      throw new Error('Review is blocked until control is handed back.');
    }
    if (!cart.desk || !cart.checkCode) throw new Error('Review requires the human-selected desk and check code.');
    if (cart.shipping !== 'express') throw new Error('Review for this test requires Express shipping.');
    await ctx.db.patch(cart._id, { reviewReached: true, phase: 'review', updatedAt: Date.now() });
    return publicCart({ ...cart, reviewReached: true, phase: 'review' });
  },
});

export const markResumed = internalMutation({
  args: { runId: v.string() },
  handler: async (ctx, args) => {
    const cart = await ctx.db
      .query('fixtureCarts')
      .withIndex('by_run_supplier', (q) => q.eq('runId', args.runId).eq('supplier', 'Paperline'))
      .unique();
    if (!cart || cart.phase === 'declined') return;
    await ctx.db.patch(cart._id, { phase: 'resumed', updatedAt: Date.now() });
  },
});
