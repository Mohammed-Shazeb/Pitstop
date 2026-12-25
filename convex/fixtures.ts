function portalShell(title: string, accent: string, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <style>
    body { margin: 0; font-family: Georgia, serif; background: #F7F6F1; color: #141414; }
    header { display: flex; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid #E4E0D6; background: #fff; }
    main { max-width: 760px; margin: 0 auto; padding: 24px 20px 48px; }
    .card { background: #fff; border: 1px solid #DDD8CC; border-radius: 12px; padding: 16px; margin-bottom: 16px; }
    a, button { cursor: pointer; }
    .muted { color: #5B6B62; font-size: 13px; }
    .price { font-weight: 700; color: ${accent}; }
    .code { font-family: ui-monospace, monospace; letter-spacing: 0.08em; }
  </style>
</head>
<body>
  <header>
    <strong>${title}</strong>
    <span class="muted">Fictional supplier · no payment</span>
  </header>
  <main>${body}</main>
</body>
</html>`;
}

export function northstarCatalogHtml(): string {
  return portalShell(
    'Northstar Paper',
    '#1F4E79',
    `<div class="card">
      <h1>Mohawk Superfine 120lb</h1>
      <p>Warehouse lot of 100 units. Merchandise $118.00 plus $24.00 freight.</p>
      <p class="price">Delivered total $142.00 · arrives Friday</p>
      <p class="muted">This quote cannot meet a Thursday deadline. No checkout is offered for late freight.</p>
    </div>`,
  );
}

export function stockroomCatalogHtml(): string {
  return portalShell(
    'Stockroom Direct',
    '#7A3E12',
    `<div class="card">
      <h1>Mohawk Superfine 120lb</h1>
      <p>One Thursday lot. Maximum 50 units. Flat lot price $40.00 delivered.</p>
      <p class="price">$40.00 · arrives Thursday</p>
      <p class="muted">Stockroom cannot fill a 100-unit order alone. Lot size is fixed at 50.</p>
    </div>`,
  );
}

export function paperlineCatalogHtml(runId: string, capability: string, origin: string): string {
  const checkout = `${origin}/portals/paperline/checkout?runId=${encodeURIComponent(runId)}&cap=${encodeURIComponent(capability)}`;
  return portalShell(
    'Paperline Wholesale',
    '#174432',
    `<div class="card">
      <h1>Mohawk Superfine 120lb</h1>
      <p>Two mutually exclusive Thursday options are listed before checkout.</p>
    </div>
    <div class="card">
      <h2>100-unit Thursday bundle</h2>
      <p>Fixed bundle. Delivered total <span class="price">$310.00</span>. Arrives Thursday.</p>
      <p class="muted">This bundle cannot be combined with the 50-unit lot.</p>
    </div>
    <div class="card">
      <h2>50-unit lot</h2>
      <p>Merchandise $40.00. Standard freight $0.00 arrives Friday. Express freight $118.00 arrives Thursday.</p>
      <p><a href="${checkout}">Open 50-unit checkout</a></p>
    </div>`,
  );
}

export function paperlineCheckoutHtml(runId: string, capability: string, origin: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Paperline checkout</title>
  <style>
    body { margin: 0; font-family: Georgia, serif; background: #FCFDFB; color: #141414; }
    header { display: flex; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid #E4E9E4; background: #fff; }
    main { max-width: 720px; margin: 0 auto; padding: 24px 20px 48px; }
    .card { background: #fff; border: 1px solid #DCE4DE; border-radius: 12px; padding: 16px; margin-bottom: 16px; }
    button, .choice { display: block; width: 100%; text-align: left; margin: 8px 0; padding: 12px; border-radius: 10px; border: 1px solid #E2E6E3; background: #fff; cursor: pointer; }
    button.primary { background: #174432; color: #fff; border-color: #174432; text-align: center; font-weight: 600; }
    .muted { color: #5B6B62; font-size: 13px; }
    .fee { color: #FF4D24; font-weight: 700; }
    .code { font-family: ui-monospace, monospace; font-size: 22px; letter-spacing: 0.08em; }
  </style>
</head>
<body>
  <header>
    <strong>Paperline</strong>
    <span class="muted">Fictional checkout · no payment</span>
  </header>
  <main>
    <div class="card">
      <div class="muted">CART REFERENCE</div>
      <div id="cartRef" class="code">loading</div>
      <p>Mohawk Superfine 120lb · 50-unit lot · merchandise $40.00</p>
      <p class="muted">A separate 100-unit Thursday bundle is listed on the Paperline catalog for $310.00 delivered. It cannot be combined with this lot.</p>
    </div>
    <div class="card" id="checkout">
      <h1>Shipping</h1>
      <p class="muted">Standard is selected. Express is the only method that arrives Thursday.</p>
      <button type="button" id="standardBtn">Standard · $0.00 · arrives Friday</button>
      <button type="button" id="expressBtn">Express · <span class="fee">$118.00</span> · arrives Thursday</button>
      <h2>Receiving desk</h2>
      <p class="muted">Choosing a desk generates a check code on this page.</p>
      <button type="button" data-desk="Dock A">Dock A</button>
      <button type="button" data-desk="Dock B">Dock B</button>
      <button type="button" data-desk="Dock C">Dock C</button>
      <p>Selected desk: <strong id="deskLabel">unset</strong></p>
      <p>Check code: <strong id="codeLabel" class="code">none</strong></p>
      <p>Selected shipping: <strong id="shipLabel">Standard · Friday · $0.00</strong></p>
      <p>Total: <strong id="totalLabel">$40.00</strong></p>
      <button type="button" class="primary" id="reviewBtn">Continue to Review</button>
      <p id="error" class="fee"></p>
    </div>
    <div class="card" id="review" hidden>
      <h1>Review</h1>
      <p>Desk: <strong id="reviewDesk"></strong></p>
      <p>Check code: <strong id="reviewCode" class="code"></strong></p>
      <p>Cart reference: <strong id="reviewCart"></strong></p>
      <p>Method: <strong id="reviewMethod"></strong></p>
      <p>Arrival: <strong id="reviewArrival"></strong></p>
      <p>Total: <strong id="reviewTotal"></strong></p>
      <p class="muted">This is a fictional review page. No order is placed.</p>
    </div>
  </main>
  <script>
    const runId = ${JSON.stringify(runId)};
    const capability = ${JSON.stringify(capability)};
    const origin = ${JSON.stringify(origin)};
    async function api(path, body) {
      const response = await fetch(origin + path, {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Request failed');
      return data;
    }
    function render(cart) {
      document.getElementById('cartRef').textContent = cart.cartRef;
      document.getElementById('deskLabel').textContent = cart.desk || 'unset';
      document.getElementById('codeLabel').textContent = cart.checkCode || 'none';
      const express = cart.shipping === 'express';
      document.getElementById('shipLabel').textContent = express
        ? 'Express · Thursday · $118.00'
        : 'Standard · Friday · $0.00';
      document.getElementById('totalLabel').textContent = express ? '$158.00' : '$40.00';
      if (cart.reviewReached) {
        document.getElementById('checkout').hidden = true;
        document.getElementById('review').hidden = false;
        document.getElementById('reviewDesk').textContent = cart.desk || '';
        document.getElementById('reviewCode').textContent = cart.checkCode || '';
        document.getElementById('reviewCart').textContent = cart.cartRef;
        document.getElementById('reviewMethod').textContent = express ? 'Express' : 'Standard';
        document.getElementById('reviewArrival').textContent = express ? 'Thursday' : 'Friday';
        document.getElementById('reviewTotal').textContent = express ? '$158.00' : '$40.00';
      }
    }
    async function refresh() {
      render(await api('/fixture/cart?runId=' + encodeURIComponent(runId) + '&cap=' + encodeURIComponent(capability)));
    }
    document.getElementById('standardBtn').onclick = async () => {
      try { render(await api('/fixture/shipping', { runId, capability, shipping: 'standard' })); }
      catch (err) { document.getElementById('error').textContent = err.message; }
    };
    document.getElementById('expressBtn').onclick = async () => {
      try { render(await api('/fixture/shipping', { runId, capability, shipping: 'express' })); }
      catch (err) { document.getElementById('error').textContent = err.message; }
    };
    document.querySelectorAll('[data-desk]').forEach((btn) => {
      btn.onclick = async () => {
        try { render(await api('/fixture/desk', { runId, capability, desk: btn.getAttribute('data-desk') })); }
        catch (err) { document.getElementById('error').textContent = err.message; }
      };
    });
    document.getElementById('reviewBtn').onclick = async () => {
      try { render(await api('/fixture/review', { runId, capability })); }
      catch (err) { document.getElementById('error').textContent = err.message; }
    };
    refresh().catch((err) => { document.getElementById('error').textContent = err.message; });
    setInterval(() => { refresh().catch(() => undefined); }, 1500);
  </script>
</body>
</html>`;
}
