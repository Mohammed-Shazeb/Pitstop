import { httpRouter } from 'convex/server';
import { httpAction } from './_generated/server';
import { internal } from './_generated/api';
import {
  northstarCatalogHtml,
  paperlineCatalogHtml,
  paperlineCheckoutHtml,
  stockroomCatalogHtml,
} from './fixtures';
import { catalogJson } from './lib/catalog';

const http = httpRouter();

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    },
  });
}

function html(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function readCap(url: URL): { runId: string | null; capability: string | null } {
  return { runId: url.searchParams.get('runId'), capability: url.searchParams.get('cap') };
}

http.route({
  path: '/health',
  method: 'GET',
  handler: httpAction(async () => json({ ok: true, service: 'pitstop-fixtures' })),
});

http.route({
  path: '/fixture/catalog/northstar',
  method: 'GET',
  handler: httpAction(async () => json(catalogJson('Northstar'))),
});

http.route({
  path: '/fixture/catalog/paperline',
  method: 'GET',
  handler: httpAction(async () => json(catalogJson('Paperline'))),
});

http.route({
  path: '/fixture/catalog/stockroom',
  method: 'GET',
  handler: httpAction(async () => json(catalogJson('Stockroom'))),
});

http.route({
  path: '/portals/northstar',
  method: 'GET',
  handler: httpAction(async () => html(northstarCatalogHtml())),
});

http.route({
  path: '/portals/stockroom',
  method: 'GET',
  handler: httpAction(async () => html(stockroomCatalogHtml())),
});

http.route({
  path: '/portals/paperline',
  method: 'GET',
  handler: httpAction(async (_ctx, request) => {
    const url = new URL(request.url);
    const { runId, capability } = readCap(url);
    if (!runId || !capability) return html('Missing fixture capability', 400);
    return html(paperlineCatalogHtml(runId, capability, url.origin));
  }),
});

http.route({
  path: '/portals/paperline/checkout',
  method: 'GET',
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const { runId, capability } = readCap(url);
    if (!runId || !capability) return html('Missing fixture capability', 400);
    const cart = await ctx.runQuery(internal.fixturesStore.getCart, { runId, capability });
    if (!cart) return html('Fixture capability is missing or expired', 403);
    return html(paperlineCheckoutHtml(runId, capability, url.origin));
  }),
});

http.route({
  path: '/fixture/cart',
  method: 'GET',
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const { runId, capability } = readCap(url);
    if (!runId || !capability) return json({ error: 'Missing fixture capability' }, 400);
    const cart = await ctx.runQuery(internal.fixturesStore.getCart, { runId, capability });
    if (!cart) return json({ error: 'Cart not found' }, 404);
    return json(cart);
  }),
});

http.route({
  path: '/fixture/shipping',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    let body: { runId?: string; capability?: string; shipping?: 'standard' | 'express' };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return json({ error: 'Invalid shipping update' }, 400);
    }
    if (!body.runId || !body.capability || (body.shipping !== 'standard' && body.shipping !== 'express')) {
      return json({ error: 'Invalid shipping update' }, 400);
    }
    try {
      const cart = await ctx.runMutation(internal.fixturesStore.setShipping, {
        runId: body.runId,
        capability: body.capability,
        shipping: body.shipping,
      });
      return json(cart);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : 'Rejected' }, 409);
    }
  }),
});

http.route({
  path: '/fixture/desk',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    const body = (await request.json()) as { runId?: string; capability?: string; desk?: 'Dock A' | 'Dock B' | 'Dock C' };
    if (!body.runId || !body.capability || !body.desk) return json({ error: 'Invalid desk update' }, 400);
    try {
      const cart = await ctx.runMutation(internal.fixturesStore.setDesk, {
        runId: body.runId,
        capability: body.capability,
        desk: body.desk,
      });
      return json(cart);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : 'Rejected' }, 409);
    }
  }),
});

http.route({
  path: '/fixture/review',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    const body = (await request.json()) as { runId?: string; capability?: string };
    if (!body.runId || !body.capability) return json({ error: 'Missing fixture capability' }, 400);
    try {
      const cart = await ctx.runMutation(internal.fixturesStore.reachReview, {
        runId: body.runId,
        capability: body.capability,
      });
      return json(cart);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : 'Rejected' }, 409);
    }
  }),
});

for (const path of ['/fixture/cart', '/fixture/shipping', '/fixture/desk', '/fixture/review']) {
  http.route({
    path,
    method: 'OPTIONS',
    handler: httpAction(async () => json({ ok: true })),
  });
}

export default http;
