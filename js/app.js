/**
 * Kaveri Tiffin & Filter Coffee — App Router & Cross-Tab Sync
 */
(function (global) {
  'use strict';

  const Store = global.CafeStore;
  let state = Store.loadState();
  let currentMode = 'staff';

  const staffShell = document.getElementById('staffShell');
  const customerShell = document.getElementById('customerShell');
  const staffMain = document.getElementById('staffMain');
  const customerMain = document.getElementById('customerMain');
  const btnModeStaff = document.getElementById('btnModeStaff');
  const btnModeCustomer = document.getElementById('btnModeCustomer');
  const sidebar = document.getElementById('staffSidebar');
  const sidebarBackdrop = document.getElementById('sidebarBackdrop');
  const mobileNavToggle = document.getElementById('mobileNavToggle');

  const modalBackdrop = document.getElementById('modalBackdrop');
  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');
  const modalClose = document.getElementById('modalClose');
  const toastContainer = document.getElementById('toastContainer');

  function toast(message, type = 'default') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    toastContainer.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function openModal(title, htmlContent) {
    modalTitle.textContent = title;
    modalBody.innerHTML = htmlContent;
    modalBackdrop.hidden = false;
    modalBackdrop.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    modalBackdrop.hidden = true;
    modalBackdrop.setAttribute('aria-hidden', 'true');
    modalBody.innerHTML = '';
  }

  modalClose.addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', (e) => { if (e.target === modalBackdrop) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modalBackdrop.hidden) closeModal(); });

  function syncNav() {
    const activeView = global.StaffPortal.getView();
    document.querySelectorAll('#staffNav .nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === activeView);
    });
  }

  function closeMobileDrawer() {
    sidebar.classList.remove('open');
    sidebarBackdrop.classList.remove('open');
    mobileNavToggle.setAttribute('aria-expanded', 'false');
  }

  mobileNavToggle.addEventListener('click', () => {
    const isOpen = sidebar.classList.toggle('open');
    sidebarBackdrop.classList.toggle('open', isOpen);
    mobileNavToggle.setAttribute('aria-expanded', String(isOpen));
  });
  sidebarBackdrop.addEventListener('click', closeMobileDrawer);

  function renderActive() {
    const ctx = {
      state,
      root: currentMode === 'staff' ? staffMain : customerMain,
      commit,
      toast,
      openModal,
      closeModal,
      syncNav,
      navigateToQR,
      openScanSimulator,
    };

    staffShell.hidden = currentMode !== 'staff';
    customerShell.hidden = currentMode !== 'customer';
    btnModeStaff.classList.toggle('active', currentMode === 'staff');
    btnModeCustomer.classList.toggle('active', currentMode === 'customer');
    mobileNavToggle.style.display = currentMode === 'staff' ? '' : 'none';

    if (currentMode === 'staff') {
      syncNav();
      global.StaffPortal.render(ctx);
    } else {
      global.CustomerPortal.render(ctx);
    }
  }

  function commit() {
    Store.saveState(state, true);
    renderActive();
  }

  function navigateToQR(sourceId) {
    currentMode = 'customer';
    global.CustomerPortal.setSource(sourceId);
    window.location.hash = `#/qr/${sourceId}`;
    closeMobileDrawer();
    renderActive();
  }

  function openScanSimulator() {
    const baseUrl = window.location.href.split('#')[0];
    const sources = [
      ...state.qrLocations.map((l) => ({ id: l.id, label: l.label, sub: l.zone })),
      ...state.tables.map((t) => ({ id: t.id, label: t.label, sub: `${t.zone} · ${t.seats} seats` })),
    ];

    openModal('Simulate Scanning a Café QR Code', `
      <p style="margin-top:0; color:var(--text-muted); font-size:0.9rem;">
        Choose a QR location (Storefront, Patio, Pickup Area, or Dine-In Table) to test the mobile ordering flow.
      </p>
      <div class="grid-2" style="gap:12px;">
        ${sources.map((s) => {
          const url = `${baseUrl}#/qr/${s.id}`;
          return `
            <button class="table-card" style="text-align:center; align-items:center; cursor:pointer;" data-sim-qr="${s.id}">
              <strong>${s.label}</strong>
              <div style="font-size:0.78rem; color:var(--text-muted);">${s.sub}</div>
              <div class="qr-box">${global.CafeQR.renderQRCodeSVG(url, { size: 92 })}</div>
              <span class="btn-primary btn-sm" style="width:100%;">Open ${s.label}</span>
            </button>
          `;
        }).join('')}
      </div>
    `);

    modalBody.querySelectorAll('[data-sim-qr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.simQr;
        closeModal();
        navigateToQR(id);
        toast(`Opened QR menu for ${id}`, 'success');
      });
    });
  }

  btnModeStaff.addEventListener('click', () => {
    currentMode = 'staff';
    window.location.hash = `#/staff/${global.StaffPortal.getView()}`;
    renderActive();
  });

  btnModeCustomer.addEventListener('click', () => {
    currentMode = 'customer';
    window.location.hash = `#/qr/${global.CustomerPortal.getSource()}`;
    renderActive();
  });

  document.getElementById('btnSimulateScan').addEventListener('click', openScanSimulator);

  document.getElementById('btnResetDemo').addEventListener('click', () => {
    state = Store.resetState();
    renderActive();
    toast('Demo data restored to defaults', 'success');
  });

  document.querySelectorAll('#staffNav .nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const view = btn.dataset.view;
      currentMode = 'staff';
      global.StaffPortal.setView(view);
      window.location.hash = `#/staff/${view}`;
      closeMobileDrawer();
      renderActive();
    });
  });

  function applyHashRoute() {
    const hash = window.location.hash || '#/staff/dashboard';
    if (hash.startsWith('#/qr/') || hash.startsWith('#/table/')) {
      const id = hash.replace('#/qr/', '').replace('#/table/', '').trim();
      currentMode = 'customer';
      global.CustomerPortal.setSource(id);
    } else if (hash.startsWith('#/staff/')) {
      const view = hash.replace('#/staff/', '').trim();
      currentMode = 'staff';
      if (view) global.StaffPortal.setView(view);
    }
    renderActive();
  }

  window.addEventListener('hashchange', applyHashRoute);

  if (Store.channel) {
    Store.channel.addEventListener('message', () => {
      state = Store.loadState();
      renderActive();
    });
  }
  window.addEventListener('storage', (e) => {
    if (e.key === Store.STORAGE_KEY) {
      state = Store.loadState();
      renderActive();
    }
  });

  applyHashRoute();
})(window);
