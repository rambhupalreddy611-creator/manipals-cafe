/**
 * Kaveri Tiffin & Filter Coffee — Customer QR Ordering (Storefront, Patio, Pickup & Tables)
 */
(function (global) {
  'use strict';

  const {
    DIETARY_LABELS,
    ORDER_STATUSES,
    calcOrderTotals,
    formatMoney,
    formatTimeAgo,
    parseOptionPriceDelta,
  } = global.CafeStore;

  const cui = {
    sourceId: 'T1', // 'storefront' | 'patio' | 'pickup' | 'T1'..'T6'
    chosenOrderType: 'Dine-In', // Used when QR location doesn't lock orderType (e.g. storefront)
    tab: 'menu', // 'menu' | 'cart' | 'orders'
    category: 'All',
    dietary: 'All',
    search: '',
    cart: [],
    guestName: '',
    placingOrder: false,
    draftRatings: {},
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function resolveSource(state) {
    const loc = state.qrLocations.find((l) => l.id === cui.sourceId);
    if (loc) {
      return {
        id: loc.id,
        label: loc.label,
        zone: loc.zone,
        fixedOrderType: loc.fixedOrderType,
        tableId: loc.tableId,
      };
    }
    const tbl = state.tables.find((t) => t.id === cui.sourceId) || state.tables[0];
    return {
      id: tbl.id,
      label: tbl.label,
      zone: tbl.zone,
      fixedOrderType: 'Dine-In',
      tableId: tbl.id,
    };
  }

  function render(ctx) {
    const { state, root } = ctx;
    const src = resolveSource(state);
    const activeOrderType = src.fixedOrderType || cui.chosenOrderType;

    // Show orders matching this QR source location
    const myOrders = state.orders.filter((o) => o.sourceLocation === src.label || (src.tableId && o.tableId === src.tableId));
    const cartCount = cui.cart.reduce((s, c) => s + c.qty, 0);
    const cartSubtotal = cui.cart.reduce((s, c) => s + c.unitPrice * c.qty, 0);

    root.innerHTML = `
      <section class="customer-hero">
        <div>
          <h1>${esc(state.cafe.name)}</h1>
          <div style="font-size:0.88rem; opacity:0.9;">${esc(state.cafe.tagline)}</div>
          <div style="font-size:0.8rem; opacity:0.85; margin-top:4px;">⏱️ Est. prep time: <strong>${esc(state.cafe.prepTimeEstimate)}</strong></div>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <span class="source-pill">📍 ${esc(src.label)} (${esc(activeOrderType)})</span>
          <button class="btn-outline btn-sm" id="btnSwitchSource" style="background:rgba(255,255,255,0.16); color:#fff; border-color:var(--brass-border);">Switch QR</button>
        </div>
      </section>

      ${state.cafe.qrOrderingPaused ? `
        <div class="paused-banner" role="alert">
          ⏸️ QR Ordering is currently paused by café staff. You can still browse the menu or check existing orders; please place new orders at the counter.
        </div>
      ` : ''}

      <div class="pill-tabs" style="margin-bottom:16px;" role="tablist">
        <button class="pill-tab ${cui.tab === 'menu' ? 'active' : ''}" data-ctab="menu" role="tab">Menu</button>
        <button class="pill-tab ${cui.tab === 'cart' ? 'active' : ''}" data-ctab="cart" role="tab">Cart (${cartCount})</button>
        <button class="pill-tab ${cui.tab === 'orders' ? 'active' : ''}" data-ctab="orders" role="tab">Order &amp; Bill (${myOrders.length})</button>
      </div>

      ${cui.tab === 'menu' ? renderCustomerMenu(state) : ''}
      ${cui.tab === 'cart' ? renderCustomerCart(state, src, activeOrderType) : ''}
      ${cui.tab === 'orders' ? renderCustomerOrders(state, myOrders) : ''}

      ${cui.tab === 'menu' && cartCount > 0 ? `
        <div class="cart-bar">
          <div>
            <strong>${cartCount} item${cartCount > 1 ? 's' : ''} in cart</strong>
            <div style="font-size:0.8rem; opacity:0.85;">Subtotal: ${formatMoney(cartSubtotal)} · ${esc(src.label)}</div>
          </div>
          <button class="btn-primary" id="btnViewCartBar">Review Order →</button>
        </div>
      ` : ''}
    `;

    bindCustomerEvents(ctx, src, activeOrderType);
  }

  function renderCustomerMenu(state) {
    const filtered = state.menu.filter((m) => {
      const okCat = cui.category === 'All' || m.category === cui.category;
      const okDiet = cui.dietary === 'All' || m.dietary.includes(cui.dietary);
      const q = cui.search.trim().toLowerCase();
      const okSearch = !q || m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q);
      return okCat && okDiet && okSearch;
    });

    return `
      <div class="toolbar">
        <input type="search" class="input" id="custSearch" placeholder="Search idli, masala dosa, filter coffee, meals..." value="${esc(cui.search)}" aria-label="Search menu" />
      </div>

      <div class="pill-tabs" style="margin-bottom:10px;">
        ${['All', ...state.categories].map((c) => `
          <button class="pill-tab ${cui.category === c ? 'active' : ''}" data-ccat="${esc(c)}">${esc(c)}</button>
        `).join('')}
      </div>

      <div class="pill-tabs" style="margin-bottom:18px;">
        ${['All', ...DIETARY_LABELS].map((d) => `
          <button class="pill-tab ${cui.dietary === d ? 'active' : ''}" style="font-size:0.78rem; padding:4px 10px;" data-cdiet="${esc(d)}">${d === 'All' ? 'All Dietary' : esc(d)}</button>
        `).join('')}
      </div>

      ${filtered.length === 0 ? `
        <div class="empty-state">
          <p>No dishes match your search or dietary filter.</p>
          <button class="btn-outline btn-sm" id="btnClearCustFilters">Clear Filters</button>
        </div>
      ` : `
        <div class="grid-2">
          ${filtered.map((item) => `
            <article class="menu-card ${item.available ? '' : 'sold-out'}">
              <img src="${esc(item.image)}" alt="${esc(item.name)}" class="menu-card-img" />
              <div class="menu-card-body">
                <div class="menu-card-top">
                  <h3 class="menu-card-title">${esc(item.name)}</h3>
                  <span class="menu-card-price">${formatMoney(item.price)}</span>
                </div>
                <p class="menu-card-desc">${esc(item.description)}</p>
                <div style="font-size:0.76rem; color:var(--text-muted);">
                  Spice: <strong>${esc(item.spice)}</strong> · Allergens: ${esc(item.allergens || 'None')}
                </div>
                <div class="tag-row">
                  ${!item.available ? `<span class="badge badge-terracotta">Unavailable</span>` : ''}
                  ${item.popular ? `<span class="badge badge-turmeric">Popular</span>` : ''}
                  ${item.dietary.map((d) => `<span class="badge badge-leaf">${esc(d)}</span>`).join('')}
                </div>
                <div class="menu-card-actions">
                  <button class="btn-primary btn-sm" style="width:100%" data-cust-add="${item.id}" ${item.available && !state.cafe.qrOrderingPaused ? '' : 'disabled'}>
                    ${!item.available ? 'Currently Unavailable' : state.cafe.qrOrderingPaused ? 'Ordering Paused' : (item.options?.length ? 'Customize &amp; Add' : 'Add to Cart')}
                  </button>
                </div>
              </div>
            </article>
          `).join('')}
        </div>
      `}
    `;
  }

  function renderCustomerCart(state, src, activeOrderType) {
    if (cui.cart.length === 0) {
      return `
        <div class="empty-state">
          <h3 style="font-family:var(--font-display); margin-top:0;">Your cart is empty</h3>
          <p>Explore our South Indian tiffin, banana-leaf meals, snacks &amp; filter coffee.</p>
          <button class="btn-primary" data-ctab="menu">Browse Menu</button>
        </div>
      `;
    }

    const tempOrder = { orderType: activeOrderType, items: cui.cart };
    const totals = calcOrderTotals(tempOrder, state.cafe);

    return `
      <div class="card card-brass" style="display:grid; gap:16px;">
        <div class="card-header" style="margin-bottom:0;">
          <h2 class="card-title">Review Order · ${esc(src.label)}</h2>
          <span class="badge badge-leaf">Source auto-detected</span>
        </div>

        ${!src.fixedOrderType ? `
          <div class="field">
            <label>Choose Order Type *</label>
            <div class="pill-tabs">
              ${['Dine-In', 'Patio', 'Takeaway', 'Pickup'].map((ot) => `
                <button type="button" class="pill-tab ${cui.chosenOrderType === ot ? 'active' : ''}" data-choose-type="${ot}">${ot}</button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div style="display:grid; gap:12px;">
          ${cui.cart.map((c, idx) => `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; padding-bottom:12px; border-bottom:1px solid var(--border);">
              <div>
                <strong>${esc(c.name)}</strong>
                <div style="font-size:0.8rem; color:var(--text-muted);">${c.options.length ? esc(c.options.join(' · ')) : 'Standard'}</div>
                ${c.notes ? `<div style="font-size:0.8rem; color:var(--terracotta);">Request: "${esc(c.notes)}"</div>` : ''}
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <button class="btn-outline btn-sm" data-cart-qty="${idx}:-1" aria-label="Decrease quantity">-</button>
                <strong>${c.qty}</strong>
                <button class="btn-outline btn-sm" data-cart-qty="${idx}:1" aria-label="Increase quantity">+</button>
                <span style="min-width:54px; text-align:right; font-weight:700;">${formatMoney(c.unitPrice * c.qty)}</span>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="field">
          <label for="custGuestName">Your Name (for order callout) *</label>
          <input id="custGuestName" class="input" placeholder="e.g. Meenakshi" value="${esc(cui.guestName)}" />
          <div class="field-error" id="guestNameError" hidden>Please enter your name before submitting.</div>
        </div>

        <div style="background:var(--surface-warm); padding:14px; border-radius:var(--radius-sm); display:grid; gap:6px; font-size:0.9rem;">
          <div style="display:flex; justify-content:space-between;"><span>Subtotal</span><span>${formatMoney(totals.subtotal)}</span></div>
          <div style="display:flex; justify-content:space-between;"><span>GST / Tax (${(state.cafe.taxRate * 100).toFixed(0)}%)</span><span>${formatMoney(totals.tax)}</span></div>
          ${totals.serviceCharge > 0 ? `<div style="display:flex; justify-content:space-between;"><span>Dine-In Service (${(state.cafe.serviceChargeRate * 100).toFixed(0)}%)</span><span>${formatMoney(totals.serviceCharge)}</span></div>` : ''}
          <div style="display:flex; justify-content:space-between; font-size:1.05rem; font-weight:700; padding-top:6px; border-top:1px solid var(--border);">
            <span>Total</span><span>${formatMoney(totals.total)}</span>
          </div>
        </div>

        <button class="btn-primary" id="btnSubmitOrder" ${cui.placingOrder || state.cafe.qrOrderingPaused ? 'disabled' : ''}>
          ${state.cafe.qrOrderingPaused ? 'QR Ordering Paused' : cui.placingOrder ? 'Sending Order...' : `Place ${esc(activeOrderType)} Order`}
        </button>
      </div>
    `;
  }

  function renderCustomerOrders(state, myOrders) {
    if (myOrders.length === 0) {
      return `
        <div class="empty-state">
          <h3 style="font-family:var(--font-display); margin-top:0;">No orders yet from this location</h3>
          <p>Browse our menu to place your order.</p>
          <button class="btn-primary" data-ctab="menu">Browse Menu</button>
        </div>
      `;
    }

    return `
      <div style="display:grid; gap:18px;">
        ${myOrders.map((ord) => {
          const totals = calcOrderTotals(ord, state.cafe);
          const curIdx = ORDER_STATUSES.indexOf(ord.status);
          const isCompleted = ord.status === 'Completed';
          const existingReview = state.reviews.find((r) => r.orderId === ord.id);
          const draft = cui.draftRatings[ord.id] || { food: 0, service: 0, comment: '' };

          return `
            <article class="card card-brass" style="display:grid; gap:14px;">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
                <div>
                  <h2 class="card-title">${esc(ord.id)} · ${esc(ord.customerName)}</h2>
                  <div style="font-size:0.82rem; color:var(--text-muted);">
                    ${esc(ord.orderType)} · ${esc(ord.sourceLocation)} · Est. ${esc(ord.prepEstimate || state.cafe.prepTimeEstimate)} · ${formatTimeAgo(ord.createdAt)}
                  </div>
                </div>
                <span class="badge ${ord.paid ? 'badge-leaf' : 'badge-terracotta'}">
                  ${ord.paid ? `Paid (${esc(ord.paymentMethod || 'Demo')})` : esc(ord.paymentMethod || 'Unpaid')}
                </span>
              </div>

              ${(ord.orderType === 'Pickup' || ord.orderType === 'Takeaway') ? `
                <div class="order-note"><strong>Pickup Info:</strong> ${esc(state.cafe.pickupInstructions)}</div>
              ` : ''}

              <!-- Progress Stepper -->
              <div>
                <div style="font-size:0.78rem; font-weight:700; color:var(--text-muted); text-transform:uppercase;">Live Order Progress (Simulated Sync)</div>
                <div class="stepper">
                  ${ORDER_STATUSES.map((st, i) => {
                    const cls = i < curIdx ? 'done' : i === curIdx ? 'current' : '';
                    return `<div class="step ${cls}">${esc(st)}</div>`;
                  }).join('')}
                </div>
              </div>

              <!-- Itemized Bill -->
              <div style="background:var(--surface-warm); padding:14px; border-radius:var(--radius-sm);">
                <div style="font-weight:700; margin-bottom:8px;">Itemized Bill</div>
                <div style="display:grid; gap:6px; font-size:0.88rem;">
                  ${ord.items.map((it) => `
                    <div style="display:flex; justify-content:space-between; gap:8px;">
                      <span>${it.qty}× ${esc(it.name)}${it.options?.length ? ` <span style="color:var(--text-muted); font-size:0.78rem;">(${esc(it.options.join(', '))})</span>` : ''}</span>
                      <span>${formatMoney(it.unitPrice * it.qty)}</span>
                    </div>
                  `).join('')}
                  <hr style="border:none; border-top:1px solid var(--border); margin:4px 0;" />
                  <div style="display:flex; justify-content:space-between; color:var(--text-muted);"><span>Subtotal</span><span>${formatMoney(totals.subtotal)}</span></div>
                  <div style="display:flex; justify-content:space-between; color:var(--text-muted);"><span>GST / Tax (${(state.cafe.taxRate * 100).toFixed(0)}%)</span><span>${formatMoney(totals.tax)}</span></div>
                  ${totals.serviceCharge > 0 ? `<div style="display:flex; justify-content:space-between; color:var(--text-muted);"><span>Service Charge</span><span>${formatMoney(totals.serviceCharge)}</span></div>` : ''}
                  <div style="display:flex; justify-content:space-between; font-weight:700; font-size:1rem; padding-top:4px;">
                    <span>Total</span><span>${formatMoney(totals.total)}</span>
                  </div>
                </div>
              </div>

              ${!ord.paid ? `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; background:var(--turmeric-light); padding:12px; border-radius:var(--radius-sm);">
                  <div style="font-size:0.83rem;"><strong>Demo Payment:</strong> Choose simulated online payment or pay at counter.</div>
                  <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    <button class="btn-outline btn-sm" data-pay-counter="${ord.id}">Pay at Counter</button>
                    <button class="btn-primary btn-sm" data-pay-demo="${ord.id}">Pay Online (Demo)</button>
                  </div>
                </div>
              ` : ''}

              ${isCompleted ? (
                existingReview || ord.reviewSubmitted ? `
                  <div style="background:var(--leaf-light); padding:12px; border-radius:var(--radius-sm);">
                    <strong style="color:var(--leaf);">Thank you for your feedback!</strong>
                    ${existingReview ? `<div style="font-size:0.85rem; margin-top:4px;">Food: ★${existingReview.foodRating}/5 · Service: ★${existingReview.serviceRating}/5 ${existingReview.comment ? `— "${esc(existingReview.comment)}"` : ''}</div>` : ''}
                  </div>
                ` : `
                  <div style="border-top:1px solid var(--border); padding-top:12px;">
                    <h3 class="card-title" style="font-size:1rem; margin-bottom:8px;">Rate Your Experience</h3>
                    <div class="form-row" style="margin-bottom:10px;">
                      <div>
                        <div style="font-size:0.82rem; font-weight:700;">Food Rating *</div>
                        <div class="star-picker">
                          ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star-btn ${draft.food >= n ? 'active' : ''}" data-star="${ord.id}:food:${n}">★</button>`).join('')}
                        </div>
                      </div>
                      <div>
                        <div style="font-size:0.82rem; font-weight:700;">Service Rating *</div>
                        <div class="star-picker">
                          ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star-btn ${draft.service >= n ? 'active' : ''}" data-star="${ord.id}:service:${n}">★</button>`).join('')}
                        </div>
                      </div>
                    </div>
                    <textarea class="textarea" rows="2" placeholder="Optional comment..." data-review-comment="${ord.id}">${esc(draft.comment)}</textarea>
                    <div style="margin-top:8px; display:flex; justify-content:flex-end;">
                      <button class="btn-leaf btn-sm" data-submit-review="${ord.id}">Submit Rating</button>
                    </div>
                  </div>
                `
              ) : `<div style="font-size:0.82rem; color:var(--text-muted);">⭐ Rating unlocks once your order is marked <strong>Completed</strong>.</div>`}
            </article>
          `;
        }).join('')}
      </div>
    `;
  }

  function bindCustomerEvents(ctx, src, activeOrderType) {
    const { state, root, commit, toast, openModal, closeModal, openScanSimulator } = ctx;

    const sw = root.querySelector('#btnSwitchSource');
    if (sw) sw.addEventListener('click', openScanSimulator);

    root.querySelectorAll('[data-ctab]').forEach((b) => b.addEventListener('click', () => { cui.tab = b.dataset.ctab; render(ctx); }));
    const vcb = root.querySelector('#btnViewCartBar');
    if (vcb) vcb.addEventListener('click', () => { cui.tab = 'cart'; render(ctx); });

    root.querySelectorAll('[data-ccat]').forEach((b) => b.addEventListener('click', () => { cui.category = b.dataset.ccat; render(ctx); }));
    root.querySelectorAll('[data-cdiet]').forEach((b) => b.addEventListener('click', () => { cui.dietary = b.dataset.cdiet; render(ctx); }));
    root.querySelectorAll('[data-choose-type]').forEach((b) => b.addEventListener('click', () => { cui.chosenOrderType = b.dataset.chooseType; render(ctx); }));

    const clr = root.querySelector('#btnClearCustFilters');
    if (clr) clr.addEventListener('click', () => { cui.category = 'All'; cui.dietary = 'All'; cui.search = ''; render(ctx); });

    const searchInp = root.querySelector('#custSearch');
    if (searchInp) {
      searchInp.addEventListener('input', (e) => {
        cui.search = e.target.value;
        render(ctx);
        const nxt = root.querySelector('#custSearch');
        if (nxt) { nxt.focus(); nxt.setSelectionRange(nxt.value.length, nxt.value.length); }
      });
    }

    root.querySelectorAll('[data-cust-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = state.menu.find((m) => m.id === btn.dataset.custAdd);
        if (item && item.available && !state.cafe.qrOrderingPaused) openCustomizeModal(ctx, item);
      });
    });

    root.querySelectorAll('[data-cart-qty]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [idx, d] = btn.dataset.cartQty.split(':').map(Number);
        if (!cui.cart[idx]) return;
        cui.cart[idx].qty += d;
        if (cui.cart[idx].qty <= 0) cui.cart.splice(idx, 1);
        render(ctx);
      });
    });

    const gn = root.querySelector('#custGuestName');
    if (gn) gn.addEventListener('input', (e) => { cui.guestName = e.target.value; });

    const subBtn = root.querySelector('#btnSubmitOrder');
    if (subBtn) {
      subBtn.addEventListener('click', () => {
        const name = cui.guestName.trim();
        const err = root.querySelector('#guestNameError');
        if (!name) { if (err) err.hidden = false; root.querySelector('#custGuestName')?.focus(); return; }

        cui.placingOrder = true;
        render(ctx);

        setTimeout(() => {
          const newOrder = {
            id: 'KVR-' + Math.floor(1050 + Math.random() * 8900),
            sourceLocation: src.label,
            orderType: activeOrderType,
            tableId: src.tableId,
            customerName: name,
            status: 'Received',
            paid: false,
            paymentMethod: null,
            prepEstimate: state.cafe.prepTimeEstimate,
            createdAt: new Date().toISOString(),
            items: cui.cart.map((c) => ({ ...c })),
            reviewSubmitted: false,
          };
          state.orders.unshift(newOrder);
          cui.cart = [];
          cui.placingOrder = false;
          cui.tab = 'orders';
          commit();
          toast(`Order ${newOrder.id} confirmed! Est. ${newOrder.prepEstimate}`, 'success');
        }, 300);
      });
    }

    root.querySelectorAll('[data-pay-counter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ord = state.orders.find((o) => o.id === btn.dataset.payCounter);
        if (ord) { ord.paymentMethod = 'Pay at Counter'; commit(); toast(`Counter payment selected for ${ord.id}`); }
      });
    });

    root.querySelectorAll('[data-pay-demo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ord = state.orders.find((o) => o.id === btn.dataset.payDemo);
        if (!ord) return;
        const totals = calcOrderTotals(ord, state.cafe);
        openModal('Demo Online Payment (Simulated)', `
          <div class="form-grid">
            <div style="background:var(--turmeric-light); padding:10px 12px; border-radius:var(--radius-sm); font-size:0.84rem;">
              <strong>Prototype Notice:</strong> Simulated demo payment only. No real UPI, card, or payment gateway is connected.
            </div>
            <div style="display:flex; justify-content:space-between; font-size:1.05rem;">
              <span>Order <strong>${esc(ord.id)}</strong></span>
              <strong>${formatMoney(totals.total)}</strong>
            </div>
            <div class="field">
              <label>Demo Method</label>
              <select class="select" id="demoPayMethod">
                <option value="Demo Online UPI/Card">Demo UPI / Card</option>
                <option value="Demo Wallet">Demo Mobile Wallet</option>
              </select>
            </div>
            <button class="btn-leaf" id="btnConfirmDemoPay">Complete Demo Payment (${formatMoney(totals.total)})</button>
          </div>
        `);
        document.getElementById('btnConfirmDemoPay').addEventListener('click', () => {
          ord.paid = true;
          ord.paymentMethod = document.getElementById('demoPayMethod').value;
          commit(); closeModal(); toast(`Demo payment recorded for ${ord.id}`, 'success');
        });
      });
    });

    root.querySelectorAll('[data-star]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [orderId, kind, val] = btn.dataset.star.split(':');
        if (!cui.draftRatings[orderId]) cui.draftRatings[orderId] = { food: 0, service: 0, comment: '' };
        cui.draftRatings[orderId][kind] = Number(val);
        render(ctx);
      });
    });

    root.querySelectorAll('[data-review-comment]').forEach((ta) => {
      ta.addEventListener('input', (e) => {
        const orderId = ta.dataset.reviewComment;
        if (!cui.draftRatings[orderId]) cui.draftRatings[orderId] = { food: 0, service: 0, comment: '' };
        cui.draftRatings[orderId].comment = e.target.value;
      });
    });

    root.querySelectorAll('[data-submit-review]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const orderId = btn.dataset.submitReview;
        const ord = state.orders.find((o) => o.id === orderId);
        if (!ord || ord.reviewSubmitted || state.reviews.some((r) => r.orderId === orderId)) {
          toast('Only one review is allowed per completed order.', 'error');
          return;
        }
        const draft = cui.draftRatings[orderId] || { food: 0, service: 0, comment: '' };
        if (!draft.food || !draft.service) {
          toast('Please rate both Food and Service (1–5 stars).', 'error');
          return;
        }
        state.reviews.unshift({
          id: 'rev' + Date.now(),
          orderId: ord.id,
          sourceLocation: ord.sourceLocation,
          customerName: ord.customerName,
          foodRating: draft.food,
          serviceRating: draft.service,
          comment: (draft.comment || '').trim(),
          createdAt: new Date().toISOString(),
        });
        ord.reviewSubmitted = true;
        commit();
        toast('Thank you for rating your meal!', 'success');
      });
    });
  }

  function openCustomizeModal(ctx, item) {
    const { openModal, closeModal, toast } = ctx;
    openModal(item.name, `
      <form id="custItemForm" class="form-grid">
        <img src="${esc(item.image)}" alt="${esc(item.name)}" style="width:100%; height:155px; object-fit:cover; border-radius:var(--radius-sm);" />
        <p style="margin:0; color:var(--text-muted); font-size:0.9rem;">${esc(item.description)}</p>
        <div style="font-size:0.8rem; color:var(--coffee-soft);">Spice: <strong>${esc(item.spice)}</strong> · Allergens: ${esc(item.allergens || 'None')}</div>
        ${(item.options || []).map((opt, idx) => `
          <div class="field">
            <label>${esc(opt.name)}</label>
            <select class="select" name="opt_${idx}">
              ${opt.choices.map((ch) => `<option value="${esc(ch)}">${esc(ch)}</option>`).join('')}
            </select>
          </div>
        `).join('')}
        <div class="form-row">
          <div class="field"><label>Quantity</label><input class="input" type="number" name="qty" min="1" max="20" value="1" required /></div>
          <div class="field"><label>Base Price</label><div style="padding:9px 0; font-weight:700;">${formatMoney(item.price)}</div></div>
        </div>
        <div class="field"><label>Special Requests</label><input class="input" name="notes" placeholder="e.g. Less oil, extra sambar" /></div>
        <button type="submit" class="btn-primary">Add to Cart</button>
      </form>
    `);

    document.getElementById('custItemForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const chosenOpts = (item.options || []).map((_, idx) => fd.get(`opt_${idx}`)).filter(Boolean);
      const delta = chosenOpts.reduce((s, ch) => s + parseOptionPriceDelta(ch), 0);
      const unitPrice = +(item.price + delta).toFixed(2);
      const qty = Math.max(1, Number(fd.get('qty')));
      const notes = (fd.get('notes') || '').trim();

      cui.cart.push({ menuId: item.id, name: item.name, basePrice: item.price, unitPrice, qty, options: chosenOpts, notes });
      closeModal();
      render(ctx);
      toast(`Added ${qty}× ${item.name} to cart`, 'success');
    });
  }

  global.CustomerPortal = {
    render,
    setSource(sourceId) { cui.sourceId = sourceId; cui.tab = 'menu'; },
    getSource() { return cui.sourceId; },
  };
})(window);
