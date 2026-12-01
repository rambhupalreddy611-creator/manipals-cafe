/**
 * Kaveri Tiffin & Filter Coffee — Owner & Staff Portal
 */
(function (global) {
  'use strict';

  const {
    CATEGORIES,
    DIETARY_LABELS,
    SPICE_LEVELS,
    ORDER_STATUSES,
    calcOrderTotals,
    formatMoney,
    formatTimeAgo,
  } = global.CafeStore;

  const ui = {
    view: 'dashboard',
    orderStatusFilter: 'All',
    orderTypeFilter: 'All',
    menuCategoryFilter: 'All',
    menuSearch: '',
    reportRange: '7d',
    feedbackMinStars: 'All',
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function statusBadge(status) {
    switch (status) {
      case 'Received': return '<span class="badge badge-turmeric">Received</span>';
      case 'Preparing': return '<span class="badge badge-terracotta">Preparing</span>';
      case 'Ready for pickup': return '<span class="badge badge-leaf">Ready for pickup</span>';
      case 'Completed': return '<span class="badge badge-neutral">Completed</span>';
      default: return `<span class="badge badge-neutral">${esc(status)}</span>`;
    }
  }

  function tableBadge(status) {
    switch (status) {
      case 'Available': return 'badge-leaf';
      case 'Occupied': return 'badge-terracotta';
      case 'Reserved': return 'badge-turmeric';
      default: return 'badge-coffee';
    }
  }

  function nextOrderStatus(current) {
    const idx = ORDER_STATUSES.indexOf(current);
    return idx >= 0 && idx < ORDER_STATUSES.length - 1 ? ORDER_STATUSES[idx + 1] : null;
  }

  function render(ctx) {
    const { state, root } = ctx;
    updateSidebarBadges(state);

    switch (ui.view) {
      case 'dashboard': root.innerHTML = renderDashboard(state); break;
      case 'orders': root.innerHTML = renderOrders(state); break;
      case 'menu': root.innerHTML = renderMenu(state); break;
      case 'qr': root.innerHTML = renderQRManagement(state); break;
      case 'tables': root.innerHTML = renderTables(state); break;
      case 'inventory': root.innerHTML = renderInventory(state); break;
      case 'reports': root.innerHTML = renderReportsAndFeedback(state); break;
      case 'controls': root.innerHTML = renderStaffControls(state); break;
      default: root.innerHTML = renderDashboard(state);
    }

    bindViewEvents(ctx);
  }

  function updateSidebarBadges(state) {
    const activeOrders = state.orders.filter((o) => o.status !== 'Completed').length;
    const badgeOrders = document.getElementById('badgeActiveOrders');
    if (badgeOrders) badgeOrders.textContent = String(activeOrders);

    const lowStockCount = state.inventory.filter((i) => i.qty <= i.reorderAt).length;
    const badgeStock = document.getElementById('badgeLowStock');
    if (badgeStock) {
      badgeStock.textContent = String(lowStockCount);
      badgeStock.hidden = lowStockCount === 0;
    }

    const onShift = state.staff.filter((s) => s.onShift).length;
    const shiftEl = document.getElementById('sidebarOnShiftCount');
    if (shiftEl) shiftEl.textContent = `${onShift} of ${state.staff.length} staff active`;

    const qrDot = document.getElementById('sidebarQrDot');
    const qrTitle = document.getElementById('sidebarQrTitle');
    if (qrDot && qrTitle) {
      qrDot.classList.toggle('paused', Boolean(state.cafe.qrOrderingPaused));
      qrTitle.textContent = state.cafe.qrOrderingPaused ? 'QR Ordering Paused' : 'QR Ordering Live';
    }
  }

  /* 1. DASHBOARD */
  function renderDashboard(state) {
    const totalSales = state.orders.reduce((s, o) => s + calcOrderTotals(o, state.cafe).total, 0);
    const activeOrders = state.orders.filter((o) => o.status !== 'Completed').length;
    const lowStock = state.inventory.filter((i) => i.qty <= i.reorderAt);

    const avgFood = state.reviews.length
      ? (state.reviews.reduce((s, r) => s + r.foodRating, 0) / state.reviews.length).toFixed(1)
      : '—';
    const avgService = state.reviews.length
      ? (state.reviews.reduce((s, r) => s + r.serviceRating, 0) / state.reviews.length).toFixed(1)
      : '—';

    const itemCounts = {};
    state.orders.forEach((o) => o.items.forEach((it) => {
      itemCounts[it.name] = (itemCounts[it.name] || 0) + it.qty;
    }));
    const topItems = Object.entries(itemCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxItemCount = topItems[0]?.[1] || 1;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Café Operations Dashboard</h1>
          <p class="page-subtitle">Today's tiffin, meals &amp; filter coffee overview (sample data).</p>
        </div>
        <div class="toolbar" style="margin-bottom:0">
          <button class="btn-outline" data-nav="orders">Orders (${activeOrders} active)</button>
          <button class="btn-leaf" data-nav="qr">QR Codes</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Today's Sales</div>
          <div class="kpi-value">${formatMoney(totalSales)}</div>
          <div class="kpi-meta">${state.orders.length} total orders</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Guest Ratings</div>
          <div class="kpi-value">★ ${avgFood} / ${avgService}</div>
          <div class="kpi-meta">Food / Service (${state.reviews.length} reviews)</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Reservations</div>
          <div class="kpi-value">${state.reservations.length}</div>
          <div class="kpi-meta">${state.tables.filter((t) => t.status === 'Available').length} of ${state.tables.length} tables open</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Low-Stock Alerts</div>
          <div class="kpi-value" style="color:${lowStock.length ? 'var(--terracotta)' : 'var(--leaf)'}">${lowStock.length}</div>
          <div class="kpi-meta">${lowStock.length ? 'Ingredients need restock' : 'Pantry well stocked'}</div>
        </div>
      </div>

      <div class="grid-2">
        <section class="card card-brass">
          <div class="card-header">
            <h2 class="card-title">Popular Dishes</h2>
            <button class="btn-outline btn-sm" data-nav="menu">Menu</button>
          </div>
          <div class="bar-list">
            ${topItems.map(([name, qty]) => `
              <div class="bar-row">
                <span>${esc(name)}</span>
                <div class="bar-track"><div class="bar-fill" style="width:${Math.round((qty / maxItemCount) * 100)}%; background:var(--leaf)"></div></div>
                <strong>${qty} sold</strong>
              </div>
            `).join('')}
          </div>
        </section>

        <section class="card card-brass">
          <div class="card-header">
            <h2 class="card-title">Low-Stock Ingredients</h2>
            <button class="btn-outline btn-sm" data-nav="inventory">Inventory</button>
          </div>
          ${lowStock.length === 0 ? `<p class="page-subtitle">All ingredients are above reorder levels.</p>` : `
            <div style="display:grid; gap:10px;">
              ${lowStock.map((item) => `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:10px; background:var(--terracotta-light); border-radius:var(--radius-sm);">
                  <div>
                    <strong>${esc(item.name)}</strong>
                    <div style="font-size:0.8rem; color:var(--terracotta);">${item.qty} ${esc(item.unit)} left (reorder at ${item.reorderAt})</div>
                  </div>
                  <button class="btn-outline btn-sm" data-quick-restock="${item.id}">+5 ${esc(item.unit)}</button>
                </div>
              `).join('')}
            </div>
          `}
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Upcoming Reservations</h2>
            <button class="btn-outline btn-sm" data-nav="tables">Tables</button>
          </div>
          ${state.reservations.length === 0 ? `<p class="page-subtitle">No reservations scheduled.</p>` : `
            <div style="display:grid; gap:10px;">
              ${state.reservations.map((r) => `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:10px; background:var(--surface-warm); border-radius:var(--radius-sm);">
                  <div>
                    <strong>${esc(r.guestName)}</strong> · Party of ${r.partySize}
                    <div style="font-size:0.8rem; color:var(--text-muted);">${esc(r.dateTime)} · ${esc(r.tableId || 'Any')}</div>
                  </div>
                  <span class="badge badge-leaf">${esc(r.status)}</span>
                </div>
              `).join('')}
            </div>
          `}
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">QR Ordering Status</h2>
            <button class="btn-outline btn-sm" data-nav="controls">Controls</button>
          </div>
          <p style="margin:0 0 10px; font-size:0.9rem;">
            Status: <span class="badge ${state.cafe.qrOrderingPaused ? 'badge-terracotta' : 'badge-leaf'}">${state.cafe.qrOrderingPaused ? 'Paused' : 'Accepting QR Orders'}</span>
          </p>
          <p style="margin:0; font-size:0.85rem; color:var(--text-muted);">
            Prep estimate: <strong>${esc(state.cafe.prepTimeEstimate)}</strong><br/>
            Pickup note: ${esc(state.cafe.pickupInstructions)}
          </p>
        </section>
      </div>
    `;
  }

  /* 2. ORDER MANAGEMENT */
  function renderOrders(state) {
    const filtered = state.orders.filter((o) => {
      const okStatus = ui.orderStatusFilter === 'All' || o.status === ui.orderStatusFilter;
      const okType = ui.orderTypeFilter === 'All' || o.orderType === ui.orderTypeFilter;
      return okStatus && okType;
    });

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Order Management</h1>
          <p class="page-subtitle">Track order source, customizations, and move orders through Received → Preparing → Ready for pickup → Completed.</p>
        </div>
      </div>

      <div class="toolbar">
        <div class="pill-tabs" role="group" aria-label="Filter by order status">
          ${['All', ...ORDER_STATUSES].map((st) => `
            <button class="pill-tab ${ui.orderStatusFilter === st ? 'active' : ''}" data-filter-status="${st}">${st}</button>
          `).join('')}
        </div>
        <select class="select input-sm" id="orderTypeSelect" aria-label="Filter by order type">
          ${['All', 'Dine-In', 'Patio', 'Takeaway', 'Pickup'].map((t) => `<option value="${t}" ${ui.orderTypeFilter === t ? 'selected' : ''}>Type: ${t}</option>`).join('')}
        </select>
      </div>

      ${filtered.length === 0 ? `<div class="empty-state">No orders match these filters.</div>` : `
        <div class="grid-3">
          ${filtered.map((o) => {
            const totals = calcOrderTotals(o, state.cafe);
            const next = nextOrderStatus(o.status);
            const notes = o.items.map((i) => i.notes).filter(Boolean);
            return `
              <article class="order-card">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                  <div>
                    <strong>${esc(o.id)}</strong>
                    <div style="font-size:0.82rem; color:var(--text-muted);">
                      ${esc(o.orderType)} · Source: <strong>${esc(o.sourceLocation || o.tableId || 'Counter')}</strong>
                    </div>
                    <div style="font-size:0.78rem; color:var(--text-muted);">${formatTimeAgo(o.createdAt)}</div>
                  </div>
                  ${statusBadge(o.status)}
                </div>

                <div style="font-size:0.86rem;">Guest: <strong>${esc(o.customerName)}</strong></div>

                <ul class="order-items-list">
                  ${o.items.map((it) => `
                    <li>
                      <strong>${it.qty}×</strong> ${esc(it.name)}
                      ${it.options?.length ? `<div style="font-size:0.78rem; color:var(--text-muted); padding-left:18px;">${esc(it.options.join(', '))}</div>` : ''}
                    </li>
                  `).join('')}
                </ul>

                ${notes.length ? `<div class="order-note"><strong>Request:</strong> ${esc(notes.join(' | '))}</div>` : ''}

                <div style="display:flex; justify-content:space-between; align-items:center; padding-top:8px; border-top:1px solid var(--border); margin-top:auto; flex-wrap:wrap; gap:8px;">
                  <div>
                    <strong>${formatMoney(totals.total)}</strong>
                    <span class="badge ${o.paid ? 'badge-leaf' : 'badge-terracotta'}" style="margin-left:6px;">
                      ${o.paid ? 'Paid (Demo)' : esc(o.paymentMethod || 'Unpaid')}
                    </span>
                  </div>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    ${!o.paid ? `<button class="btn-outline btn-sm" data-mark-paid="${o.id}">Mark Paid</button>` : ''}
                    ${next ? `<button class="btn-primary btn-sm" data-advance-order="${o.id}">→ ${next}</button>` : ''}
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `}
    `;
  }

  /* 3. MENU MANAGEMENT */
  function renderMenu(state) {
    const filtered = state.menu.filter((m) => {
      const okCat = ui.menuCategoryFilter === 'All' || m.category === ui.menuCategoryFilter;
      const q = ui.menuSearch.trim().toLowerCase();
      const okSearch = !q || m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q);
      return okCat && okSearch;
    });

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Menu Management</h1>
          <p class="page-subtitle">Add, edit, price, and toggle dish availability. Updates sync live to all QR menus.</p>
        </div>
        <button class="btn-primary" id="btnAddMenuItem">+ Add Dish</button>
      </div>

      <div class="toolbar">
        <div class="pill-tabs">
          ${['All', ...state.categories].map((cat) => `
            <button class="pill-tab ${ui.menuCategoryFilter === cat ? 'active' : ''}" data-menu-cat="${esc(cat)}">${esc(cat)}</button>
          `).join('')}
        </div>
        <input type="search" class="input input-sm" id="staffMenuSearch" placeholder="Search dishes..." value="${esc(ui.menuSearch)}" aria-label="Search dishes" />
      </div>

      <div class="grid-3">
        ${filtered.map((item) => `
          <article class="menu-card ${item.available ? '' : 'sold-out'}">
            <img src="${esc(item.image)}" alt="${esc(item.name)}" class="menu-card-img" />
            <div class="menu-card-body">
              <div class="menu-card-top">
                <h3 class="menu-card-title">${esc(item.name)}</h3>
                <span class="menu-card-price">${formatMoney(item.price)}</span>
              </div>
              <div style="font-size:0.78rem; color:var(--text-muted);">${esc(item.category)} · Spice: ${esc(item.spice)}</div>
              <p class="menu-card-desc">${esc(item.description)}</p>
              <div style="font-size:0.76rem; color:var(--text-muted);">Allergens: ${esc(item.allergens || 'None')}</div>
              <div class="tag-row">
                <span class="badge ${item.available ? 'badge-leaf' : 'badge-terracotta'}">${item.available ? 'Available' : 'Unavailable'}</span>
                ${item.dietary.map((d) => `<span class="badge badge-coffee">${esc(d)}</span>`).join('')}
              </div>
              <div class="menu-card-actions">
                <button class="btn-outline btn-sm" data-toggle-avail="${item.id}">${item.available ? 'Mark Unavailable' : 'Mark Available'}</button>
                <button class="btn-outline btn-sm" data-edit-menu="${item.id}">Edit</button>
                <button class="btn-danger btn-sm" data-delete-menu="${item.id}">Delete</button>
              </div>
            </div>
          </article>
        `).join('')}
      </div>
    `;
  }

  /* 4. QR MANAGEMENT */
  function renderQRManagement(state) {
    const baseUrl = window.location.href.split('#')[0];
    const allQRs = [
      ...state.qrLocations.map((loc) => ({
        id: loc.id,
        title: loc.label,
        subtitle: `${loc.zone} · ${loc.fixedOrderType ? `Auto: ${loc.fixedOrderType}` : 'Customer chooses order type'}`,
        url: `${baseUrl}#/qr/${loc.id}`,
      })),
      ...state.tables.map((t) => ({
        id: t.id,
        title: t.label,
        subtitle: `${t.zone} · ${t.seats} seats · Auto: Dine-In`,
        url: `${baseUrl}#/qr/${t.id}`,
      })),
    ];

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">QR Code Management</h1>
          <p class="page-subtitle">Distinct simulated QR codes for Storefront, Patio, Pickup Area, and each Dine-In Table.</p>
        </div>
      </div>

      <div class="grid-3">
        ${allQRs.map((q) => `
          <div class="table-card">
            <div>
              <strong>${esc(q.title)}</strong>
              <div style="font-size:0.8rem; color:var(--text-muted);">${esc(q.subtitle)}</div>
            </div>
            <div class="qr-box" id="qr-wrap-${esc(q.id)}">${global.CafeQR.renderQRCodeSVG(q.url, { size: 136 })}</div>
            <code style="font-size:0.72rem; color:var(--text-muted); word-break:break-all;">${esc(q.url)}</code>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button class="btn-primary btn-sm" style="flex:1" data-open-qr="${esc(q.id)}">Open Menu</button>
              <button class="btn-outline btn-sm" data-download-qr="${esc(q.id)}">Download SVG</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  /* 5. TABLES & RESERVATIONS */
  function renderTables(state) {
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Tables &amp; Reservations</h1>
          <p class="page-subtitle">Monitor dine-in table availability and manage guest bookings.</p>
        </div>
        <button class="btn-primary" id="btnAddReservation">+ New Reservation</button>
      </div>

      <div class="grid-3" style="margin-bottom:26px;">
        ${state.tables.map((t) => `
          <div class="table-card">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <div>
                <strong>${esc(t.label)}</strong>
                <div style="font-size:0.8rem; color:var(--text-muted);">${esc(t.zone)} · ${t.seats} seats</div>
              </div>
              <span class="badge ${tableBadge(t.status)}">${esc(t.status)}</span>
            </div>
            <select class="select" data-table-status="${t.id}" aria-label="Status for ${esc(t.label)}">
              ${['Available', 'Occupied', 'Reserved', 'Needs Cleaning'].map((s) => `<option value="${s}" ${t.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
        `).join('')}
      </div>

      <h2 class="card-title" style="margin-bottom:12px;">Reservations</h2>
      ${state.reservations.length === 0 ? `<div class="empty-state">No reservations booked.</div>` : `
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Guest</th><th>Party</th><th>Time</th><th>Table</th><th>Notes</th><th>Action</th></tr>
            </thead>
            <tbody>
              ${state.reservations.map((r) => `
                <tr>
                  <td><strong>${esc(r.guestName)}</strong><div style="font-size:0.78rem; color:var(--text-muted);">${esc(r.phone)}</div></td>
                  <td>${r.partySize}</td>
                  <td>${esc(r.dateTime)}</td>
                  <td><span class="badge badge-coffee">${esc(r.tableId || 'Any')}</span></td>
                  <td>${esc(r.notes || '—')}</td>
                  <td><button class="btn-danger btn-sm" data-delete-res="${r.id}">Cancel</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    `;
  }

  /* 6. INVENTORY */
  function renderInventory(state) {
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Inventory &amp; Pantry</h1>
          <p class="page-subtitle">Track rice, lentils, filter coffee, cooking oil, and dairy with low-stock alerts.</p>
        </div>
        <button class="btn-primary" id="btnAddInventory">+ Add Ingredient</button>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Ingredient</th><th>Category</th><th>In Stock</th><th>Reorder At</th><th>Status</th><th>Adjust</th></tr>
          </thead>
          <tbody>
            ${state.inventory.map((item) => {
              const isLow = item.qty <= item.reorderAt;
              return `
                <tr>
                  <td><strong>${esc(item.name)}</strong></td>
                  <td>${esc(item.category)}</td>
                  <td><strong>${item.qty}</strong> ${esc(item.unit)}</td>
                  <td>${item.reorderAt} ${esc(item.unit)}</td>
                  <td><span class="badge ${isLow ? 'badge-terracotta' : 'badge-leaf'}">${isLow ? 'Low Stock' : 'Healthy'}</span></td>
                  <td>
                    <div style="display:flex; gap:6px;">
                      <button class="btn-outline btn-sm" data-inv-delta="${item.id}:-1">-1</button>
                      <button class="btn-outline btn-sm" data-inv-delta="${item.id}:1">+1</button>
                      <button class="btn-leaf btn-sm" data-inv-delta="${item.id}:5">+5</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  /* 7. REPORTS & FEEDBACK */
  function renderReportsAndFeedback(state) {
    const mult = ui.reportRange === 'today' ? 1 : ui.reportRange === '7d' ? 6.5 : 25;
    const baseSales = state.orders.reduce((s, o) => s + calcOrderTotals(o, state.cafe).total, 0);
    const estSales = baseSales * mult;
    const estOrders = Math.round(state.orders.length * mult);

    const avgFood = state.reviews.length ? (state.reviews.reduce((s, r) => s + r.foodRating, 0) / state.reviews.length).toFixed(1) : '—';
    const avgService = state.reviews.length ? (state.reviews.reduce((s, r) => s + r.serviceRating, 0) / state.reviews.length).toFixed(1) : '—';

    const itemTotals = {};
    state.orders.forEach((o) => o.items.forEach((i) => {
      itemTotals[i.name] = (itemTotals[i.name] || 0) + Math.round(i.qty * mult);
    }));
    const bestSellers = Object.entries(itemTotals).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxSold = bestSellers[0]?.[1] || 1;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Reports &amp; Customer Feedback</h1>
          <p class="page-subtitle">Sales volume, best-selling South Indian dishes, and guest ratings.</p>
        </div>
        <select class="select input-sm" id="reportRangeSelect" aria-label="Select date range">
          <option value="today" ${ui.reportRange === 'today' ? 'selected' : ''}>Today (Live Sample)</option>
          <option value="7d" ${ui.reportRange === '7d' ? 'selected' : ''}>Last 7 Days (Projected)</option>
          <option value="30d" ${ui.reportRange === '30d' ? 'selected' : ''}>Last 30 Days (Projected)</option>
        </select>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Sales Revenue</div>
          <div class="kpi-value">${formatMoney(estSales)}</div>
          <div class="kpi-meta">Includes 5% tax &amp; dine-in service</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Order Volume</div>
          <div class="kpi-value">${estOrders}</div>
          <div class="kpi-meta">Across Dine-In, Patio &amp; Pickup</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Food Rating</div>
          <div class="kpi-value">★ ${avgFood}</div>
          <div class="kpi-meta">${state.reviews.length} verified reviews</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Service Rating</div>
          <div class="kpi-value">★ ${avgService}</div>
          <div class="kpi-meta">Out of 5.0 stars</div>
        </div>
      </div>

      <div class="grid-2">
        <section class="card card-brass">
          <div class="card-header"><h2 class="card-title">Best-Selling Dishes</h2></div>
          <div class="bar-list">
            ${bestSellers.map(([name, qty]) => `
              <div class="bar-row">
                <span>${esc(name)}</span>
                <div class="bar-track"><div class="bar-fill" style="width:${Math.round((qty / maxSold) * 100)}%"></div></div>
                <strong>${qty}</strong>
              </div>
            `).join('')}
          </div>
        </section>

        <section class="card card-brass">
          <div class="card-header"><h2 class="card-title">Customer Comments</h2></div>
          <div style="display:grid; gap:12px;">
            ${state.reviews.map((r) => `
              <div style="padding:12px; background:var(--surface-warm); border-radius:var(--radius-sm);">
                <div style="display:flex; justify-content:space-between; font-size:0.84rem; margin-bottom:4px;">
                  <strong>${esc(r.customerName)} (${esc(r.sourceLocation || 'Guest')})</strong>
                  <span>Food ★${r.foodRating} · Service ★${r.serviceRating}</span>
                </div>
                <div style="font-size:0.88rem; color:var(--coffee-soft);">${r.comment ? `"${esc(r.comment)}"` : '<em>No written comment</em>'}</div>
              </div>
            `).join('')}
          </div>
        </section>
      </div>
    `;
  }

  /* 8. STAFF CONTROLS */
  function renderStaffControls(state) {
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Staff Controls &amp; Access</h1>
          <p class="page-subtitle">Pause QR ordering, update pickup instructions &amp; prep estimates, and manage team access.</p>
        </div>
        <button class="btn-primary" id="btnAddStaff">+ Add Staff Member</button>
      </div>

      <div class="grid-2" style="margin-bottom:22px;">
        <section class="card card-brass">
          <div class="card-header">
            <h2 class="card-title">Live QR Ordering Control</h2>
            <span class="badge ${state.cafe.qrOrderingPaused ? 'badge-terracotta' : 'badge-leaf'}">
              ${state.cafe.qrOrderingPaused ? 'Paused' : 'Active'}
            </span>
          </div>
          <p style="margin:0 0 14px; font-size:0.88rem; color:var(--text-muted);">
            Pause incoming QR orders during kitchen rush or closing. Customers scanning any QR code will see a notice immediately.
          </p>
          <button class="btn-${state.cafe.qrOrderingPaused ? 'leaf' : 'danger'}" id="btnToggleQrPause">
            ${state.cafe.qrOrderingPaused ? 'Resume QR Ordering' : 'Pause QR Ordering'}
          </button>
        </section>

        <section class="card card-brass">
          <div class="card-header"><h2 class="card-title">Prep Time &amp; Pickup Instructions</h2></div>
          <form id="cafeSettingsForm" class="form-grid">
            <div class="field">
              <label>Estimated Preparation Time</label>
              <input class="input" name="prepTimeEstimate" value="${esc(state.cafe.prepTimeEstimate)}" required />
            </div>
            <div class="field">
              <label>Pickup Instructions</label>
              <textarea class="textarea" rows="2" name="pickupInstructions" required>${esc(state.cafe.pickupInstructions)}</textarea>
            </div>
            <button type="submit" class="btn-primary btn-sm">Save Instructions</button>
          </form>
        </section>
      </div>

      <h2 class="card-title" style="margin-bottom:12px;">Staff Profiles &amp; Access</h2>
      <div class="grid-3">
        ${state.staff.map((s) => `
          <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:8px;">
              <div>
                <h3 class="card-title">${esc(s.name)}</h3>
                <div style="font-size:0.84rem; color:var(--terracotta); font-weight:600;">${esc(s.role)}</div>
              </div>
              <span class="badge ${s.onShift ? 'badge-leaf' : 'badge-neutral'}">${s.onShift ? 'On Shift' : 'Off Shift'}</span>
            </div>
            <div style="font-size:0.82rem; color:var(--text-muted); margin-bottom:10px;">
              <div>🔐 Access: <strong>${esc(s.access)}</strong></div>
              <div>📅 ${esc(s.schedule)}</div>
              <div>📞 ${esc(s.phone)}</div>
            </div>
            <button class="btn-outline btn-sm" data-toggle-shift="${s.id}">
              ${s.onShift ? 'Clock Out' : 'Clock In'}
            </button>
          </div>
        `).join('')}
      </div>
    `;
  }

  /* EVENT BINDINGS */
  function bindViewEvents(ctx) {
    const { state, root, commit, toast, openModal, closeModal, navigateToQR } = ctx;

    root.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', () => {
        ui.view = el.dataset.nav;
        ctx.syncNav();
        render(ctx);
      });
    });

    root.querySelectorAll('[data-quick-restock]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = state.inventory.find((i) => i.id === btn.dataset.quickRestock);
        if (item) { item.qty += 5; commit(); toast(`Restocked ${item.name} (+5 ${item.unit})`, 'success'); }
      });
    });

    // Orders
    root.querySelectorAll('[data-filter-status]').forEach((btn) => {
      btn.addEventListener('click', () => { ui.orderStatusFilter = btn.dataset.filterStatus; render(ctx); });
    });
    const typeSel = root.querySelector('#orderTypeSelect');
    if (typeSel) typeSel.addEventListener('change', () => { ui.orderTypeFilter = typeSel.value; render(ctx); });

    root.querySelectorAll('[data-advance-order]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ord = state.orders.find((o) => o.id === btn.dataset.advanceOrder);
        if (!ord) return;
        const next = nextOrderStatus(ord.status);
        if (next) { ord.status = next; commit(); toast(`${ord.id} → ${next}`, 'success'); }
      });
    });

    root.querySelectorAll('[data-mark-paid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ord = state.orders.find((o) => o.id === btn.dataset.markPaid);
        if (ord) { ord.paid = true; ord.paymentMethod = 'Counter Paid (Demo)'; commit(); toast(`${ord.id} marked Paid (Demo)`, 'success'); }
      });
    });

    // Menu
    root.querySelectorAll('[data-menu-cat]').forEach((btn) => {
      btn.addEventListener('click', () => { ui.menuCategoryFilter = btn.dataset.menuCat; render(ctx); });
    });
    const menuSearch = root.querySelector('#staffMenuSearch');
    if (menuSearch) {
      menuSearch.addEventListener('input', (e) => {
        ui.menuSearch = e.target.value;
        render(ctx);
        const inp = root.querySelector('#staffMenuSearch');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      });
    }

    root.querySelectorAll('[data-toggle-avail]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = state.menu.find((m) => m.id === btn.dataset.toggleAvail);
        if (item) { item.available = !item.available; commit(); toast(`${item.name} is now ${item.available ? 'Available' : 'Unavailable'}`, 'success'); }
      });
    });

    root.querySelectorAll('[data-delete-menu]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.menu = state.menu.filter((m) => m.id !== btn.dataset.deleteMenu);
        commit(); toast('Dish removed from menu');
      });
    });

    const addMenuBtn = root.querySelector('#btnAddMenuItem');
    if (addMenuBtn) addMenuBtn.addEventListener('click', () => openMenuModal(ctx, null));
    root.querySelectorAll('[data-edit-menu]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = state.menu.find((m) => m.id === btn.dataset.editMenu);
        if (item) openMenuModal(ctx, item);
      });
    });

    // QR Management
    root.querySelectorAll('[data-open-qr]').forEach((btn) => {
      btn.addEventListener('click', () => navigateToQR(btn.dataset.openQr));
    });
    root.querySelectorAll('[data-download-qr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.downloadQr;
        const wrap = root.querySelector(`#qr-wrap-${id}`);
        if (!wrap) return;
        const blob = new Blob([wrap.innerHTML], { type: 'image/svg+xml' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `kaveri-qr-${id}.svg`;
        a.click();
        URL.revokeObjectURL(a.href);
        toast(`Downloaded QR SVG for ${id}`, 'success');
      });
    });

    // Tables & Reservations
    root.querySelectorAll('[data-table-status]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const tbl = state.tables.find((t) => t.id === sel.dataset.tableStatus);
        if (tbl) { tbl.status = sel.value; commit(); toast(`${tbl.label} → ${tbl.status}`); }
      });
    });

    const addResBtn = root.querySelector('#btnAddReservation');
    if (addResBtn) {
      addResBtn.addEventListener('click', () => {
        openModal('New Table Reservation', `
          <form id="resForm" class="form-grid">
            <div class="field"><label>Guest Name *</label><input class="input" name="guestName" required /></div>
            <div class="form-row">
              <div class="field"><label>Phone *</label><input class="input" name="phone" required /></div>
              <div class="field"><label>Party Size *</label><input class="input" type="number" name="partySize" min="1" max="12" value="2" required /></div>
            </div>
            <div class="form-row">
              <div class="field"><label>Date &amp; Time *</label><input class="input" name="dateTime" placeholder="Today, 6:00 PM" required /></div>
              <div class="field"><label>Table</label>
                <select class="select" name="tableId">
                  ${state.tables.map((t) => `<option value="${t.id}">${esc(t.label)} (${t.seats} seats)</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="field"><label>Notes</label><input class="input" name="notes" /></div>
            <button type="submit" class="btn-primary">Confirm Booking</button>
          </form>
        `);
        document.getElementById('resForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          state.reservations.unshift({
            id: 'RES-' + Math.floor(200 + Math.random() * 799),
            guestName: fd.get('guestName').trim(),
            phone: fd.get('phone').trim(),
            partySize: Number(fd.get('partySize')),
            tableId: fd.get('tableId'),
            dateTime: fd.get('dateTime').trim(),
            status: 'Confirmed',
            notes: fd.get('notes').trim(),
          });
          commit(); closeModal(); toast('Reservation confirmed', 'success');
        });
      });
    }
    root.querySelectorAll('[data-delete-res]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.reservations = state.reservations.filter((r) => r.id !== btn.dataset.deleteRes);
        commit(); toast('Reservation cancelled');
      });
    });

    // Inventory
    root.querySelectorAll('[data-inv-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [id, delta] = btn.dataset.invDelta.split(':');
        const item = state.inventory.find((i) => i.id === id);
        if (item) { item.qty = Math.max(0, item.qty + Number(delta)); commit(); }
      });
    });

    const addInvBtn = root.querySelector('#btnAddInventory');
    if (addInvBtn) {
      addInvBtn.addEventListener('click', () => {
        openModal('Add Pantry Ingredient', `
          <form id="invForm" class="form-grid">
            <div class="field"><label>Ingredient Name *</label><input class="input" name="name" required /></div>
            <div class="form-row">
              <div class="field"><label>Category</label><input class="input" name="category" value="Grains" required /></div>
              <div class="field"><label>Unit</label><input class="input" name="unit" value="kg" required /></div>
            </div>
            <div class="form-row">
              <div class="field"><label>Quantity *</label><input class="input" type="number" min="0" name="qty" value="10" required /></div>
              <div class="field"><label>Low-Stock Threshold *</label><input class="input" type="number" min="1" name="reorderAt" value="5" required /></div>
            </div>
            <button type="submit" class="btn-primary">Add Ingredient</button>
          </form>
        `);
        document.getElementById('invForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          state.inventory.push({
            id: 'inv' + Date.now(),
            name: fd.get('name').trim(),
            category: fd.get('category').trim(),
            unit: fd.get('unit').trim(),
            qty: Number(fd.get('qty')),
            reorderAt: Number(fd.get('reorderAt')),
          });
          commit(); closeModal(); toast('Ingredient added', 'success');
        });
      });
    }

    // Reports
    const repSel = root.querySelector('#reportRangeSelect');
    if (repSel) repSel.addEventListener('change', () => { ui.reportRange = repSel.value; render(ctx); });

    // Staff Controls
    const pauseBtn = root.querySelector('#btnToggleQrPause');
    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => {
        state.cafe.qrOrderingPaused = !state.cafe.qrOrderingPaused;
        commit();
        toast(state.cafe.qrOrderingPaused ? 'QR ordering paused' : 'QR ordering resumed', state.cafe.qrOrderingPaused ? 'error' : 'success');
      });
    }

    const settingsForm = root.querySelector('#cafeSettingsForm');
    if (settingsForm) {
      settingsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        state.cafe.prepTimeEstimate = fd.get('prepTimeEstimate').trim();
        state.cafe.pickupInstructions = fd.get('pickupInstructions').trim();
        commit();
        toast('Pickup & prep settings updated', 'success');
      });
    }

    root.querySelectorAll('[data-toggle-shift]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = state.staff.find((x) => x.id === btn.dataset.toggleShift);
        if (s) { s.onShift = !s.onShift; commit(); toast(`${s.name} is now ${s.onShift ? 'On Shift' : 'Off Shift'}`); }
      });
    });

    const addStaffBtn = root.querySelector('#btnAddStaff');
    if (addStaffBtn) {
      addStaffBtn.addEventListener('click', () => {
        openModal('Add Staff Member', `
          <form id="staffForm" class="form-grid">
            <div class="field"><label>Name *</label><input class="input" name="name" required /></div>
            <div class="form-row">
              <div class="field"><label>Role *</label><input class="input" name="role" required /></div>
              <div class="field"><label>Access Level</label>
                <select class="select" name="access">
                  <option>Kitchen Staff</option><option>Counter &amp; Bar</option><option>Manager</option><option>Owner (Full Access)</option>
                </select>
              </div>
            </div>
            <div class="form-row">
              <div class="field"><label>Phone</label><input class="input" name="phone" /></div>
              <div class="field"><label>Schedule *</label><input class="input" name="schedule" placeholder="Mon–Fri · 7am–3pm" required /></div>
            </div>
            <button type="submit" class="btn-primary">Save Staff</button>
          </form>
        `);
        document.getElementById('staffForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          state.staff.push({
            id: 'st' + Date.now(),
            name: fd.get('name').trim(),
            role: fd.get('role').trim(),
            access: fd.get('access'),
            phone: fd.get('phone').trim() || '—',
            schedule: fd.get('schedule').trim(),
            onShift: true,
          });
          commit(); closeModal(); toast('Staff member added', 'success');
        });
      });
    }
  }

  function openMenuModal(ctx, existing) {
    const { state, commit, closeModal, openModal, toast } = ctx;
    const isEdit = Boolean(existing);
    openModal(isEdit ? `Edit ${existing.name}` : 'Add South Indian Dish', `
      <form id="menuForm" class="form-grid">
        <div class="field"><label>Dish Name *</label><input class="input" name="name" required value="${esc(existing?.name || '')}" /></div>
        <div class="form-row">
          <div class="field"><label>Category *</label>
            <select class="select" name="category">
              ${CATEGORIES.map((c) => `<option value="${esc(c)}" ${existing?.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Price (₹) *</label><input class="input" type="number" min="10" name="price" required value="${existing ? existing.price : '110'}" /></div>
        </div>
        <div class="form-row">
          <div class="field"><label>Spice Level</label>
            <select class="select" name="spice">
              ${SPICE_LEVELS.map((sp) => `<option value="${sp}" ${existing?.spice === sp ? 'selected' : ''}>${sp}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Photo</label>
            <select class="select" name="image">
              <option value="assets/idli-vada.jpg" ${existing?.image === 'assets/idli-vada.jpg' ? 'selected' : ''}>Idli / Vada / Meals</option>
              <option value="assets/masala-dosa.jpg" ${existing?.image === 'assets/masala-dosa.jpg' ? 'selected' : ''}>Masala Dosa</option>
              <option value="assets/latte.jpg" ${existing?.image === 'assets/latte.jpg' ? 'selected' : ''}>Filter Coffee / Drinks</option>
            </select>
          </div>
        </div>
        <div class="field"><label>Allergens</label><input class="input" name="allergens" value="${esc(existing?.allergens || 'None')}" /></div>
        <div class="field"><label>Description *</label><textarea class="textarea" rows="2" name="description" required>${esc(existing?.description || '')}</textarea></div>
        <div class="field">
          <label>Dietary Labels</label>
          <div style="display:flex; flex-wrap:wrap; gap:10px;">
            ${DIETARY_LABELS.map((d) => `
              <label style="display:inline-flex; align-items:center; gap:5px; font-weight:500;">
                <input type="checkbox" name="dietary" value="${esc(d)}" ${existing?.dietary?.includes(d) ? 'checked' : ''} /> ${esc(d)}
              </label>
            `).join('')}
          </div>
        </div>
        <label style="display:inline-flex; align-items:center; gap:8px; font-weight:600;">
          <input type="checkbox" name="available" ${existing ? (existing.available ? 'checked' : '') : 'checked'} /> Available for ordering
        </label>
        <button type="submit" class="btn-primary">${isEdit ? 'Save Dish' : 'Add to Menu'}</button>
      </form>
    `);

    document.getElementById('menuForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        id: existing ? existing.id : 'si' + Date.now(),
        name: fd.get('name').trim(),
        category: fd.get('category'),
        price: parseFloat(fd.get('price')),
        spice: fd.get('spice'),
        allergens: fd.get('allergens').trim() || 'None',
        image: fd.get('image'),
        description: fd.get('description').trim(),
        dietary: fd.getAll('dietary'),
        available: fd.get('available') === 'on',
        popular: existing?.popular || false,
        options: existing?.options || [],
      };
      if (isEdit) {
        const idx = state.menu.findIndex((m) => m.id === existing.id);
        if (idx >= 0) state.menu[idx] = payload;
        toast(`Updated ${payload.name}`, 'success');
      } else {
        state.menu.unshift(payload);
        toast(`Added ${payload.name}`, 'success');
      }
      commit();
      closeModal();
    });
  }

  global.StaffPortal = {
    render,
    setView(v) { ui.view = v; },
    getView() { return ui.view; },
  };
})(window);
