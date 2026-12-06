(() => {
  'use strict';

  const source = document.getElementById('aio-navigation');
  if (!source || !document.body) return;

  const config = JSON.parse(source.textContent);
  const base = new URL(config.base, location.href);
  if (base.origin !== location.origin) return;
  const viewKey = 'freeside-aio:' + base.pathname;
  const content = document.querySelector('td.background');
  const header = document.querySelector('table.fshead');
  if (!header || !content) return;
  const atHome = [base.pathname, new URL('index.html', base).pathname].includes(location.pathname);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function httpUrl(value) {
    if (!value) return null;
    try {
      const url = new URL(value, base);
      return /^(https?:)$/.test(url.protocol) ? url : null;
    } catch {
      return null;
    }
  }

  function link(text, url, className) {
    const node = el('a', className, text);
    node.href = url;
    return node;
  }

  function button(text, className) {
    const node = el('button', className, text);
    node.type = 'button';
    return node;
  }

  function preference(value) {
    try {
      if (value !== undefined) localStorage.setItem(viewKey, value);
      return localStorage.getItem(viewKey);
    } catch {
      return null;
    }
  }

  const currentUrl = new URL(location.href);
  const requestedView = atHome ? currentUrl.searchParams.get('aio-view') : null;
  if (requestedView === 'workspace' || requestedView === 'classic') {
    preference(requestedView);
    currentUrl.searchParams.delete('aio-view');
    history.replaceState(history.state, '', currentUrl);
  }
  const enabled = requestedView === 'workspace' ||
    (requestedView !== 'classic' && preference() === 'workspace');

  function viewUrl(view) {
    const url = new URL(base);
    url.searchParams.set('aio-view', view);
    return url;
  }

  if (!enabled) {
    if (atHome) {
      content.querySelector('h1')?.after(
        link('Open Freeside Workspace', viewUrl('workspace'), 'aio-enable')
      );
    }
    return;
  }

  function collect(items, trail = []) {
    return items.flatMap(item => {
      if (item.children) return collect(item.children, [...trail, item.label]);
      const url = httpUrl(item.url);
      return url ? [{ ...item, url, trail }] : [];
    });
  }

  const pages = collect(config.items);

  function itemLink(item) {
    const anchor = link(item.label, item.url, 'aio-nav-link');
    if (item.hint) anchor.title = item.hint;
    if (item.url.pathname === location.pathname && item.url.search === location.search &&
        item.url.origin === location.origin) {
      anchor.setAttribute('aria-current', 'page');
    }
    return anchor;
  }

  function menu(items) {
    const list = el('ul', 'aio-menu');
    for (const item of items) {
      const row = el('li');
      if (item.children) {
        const group = el('details');
        group.append(el('summary', '', item.label), menu(item.children));
        if (group.querySelector('[aria-current=page]')) group.open = true;
        row.append(group);
      } else {
        const url = httpUrl(item.url);
        if (!url) continue;
        row.append(itemLink({ ...item, url }));
      }
      list.append(row);
    }
    return list;
  }

  const shell = el('div', 'aio-shell');
  const brand = link('Freeside', base, 'aio-brand');
  brand.prepend(el('span', 'aio-mark', 'F'));
  const top = el('div', 'aio-top');
  const toggle = button('Browse modules', 'aio-button aio-nav-toggle');
  const finder = button('Find a page', 'aio-button aio-find');
  const classic = link('Classic view', viewUrl('classic'), 'aio-classic');
  top.append(brand, toggle, finder, classic);

  const nav = el('nav', 'aio-side');
  nav.id = 'aio-modules';
  nav.setAttribute('aria-label', 'Freeside modules');
  nav.hidden = true;
  nav.append(menu(config.items));
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', nav.id);
  toggle.addEventListener('click', () => {
    nav.hidden = !nav.hidden;
    toggle.setAttribute('aria-expanded', String(!nav.hidden));
  });
  nav.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    nav.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.focus();
  });
  shell.append(top, nav);
  header.before(shell);

  const dialog = el('dialog', 'aio-dialog');
  dialog.setAttribute('aria-label', 'Find a Freeside page');
  const search = el('input', 'aio-query');
  search.type = 'search';
  search.autocomplete = 'off';
  search.placeholder = 'Search pages and actions';
  search.setAttribute('aria-label', 'Search pages and actions');
  const close = button('Close', 'aio-button');
  const searchbar = el('div', 'aio-dialog-bar');
  searchbar.append(search, close);
  const results = el('ul', 'aio-results');
  dialog.append(searchbar, results);
  document.body.append(dialog);

  function renderResults() {
    const words = search.value.toLowerCase().trim().split(/\s+/);
    const matches = pages.filter(item => {
      const terms = [item.label, ...item.trail, item.hint].join(' ').toLowerCase();
      return words.every(word => terms.includes(word));
    });
    results.replaceChildren();
    for (const item of matches.slice(0, 40)) {
      const row = el('li');
      const anchor = itemLink(item);
      if (item.trail.length) anchor.append(el('small', '', item.trail.join(' / ')));
      row.append(anchor);
      results.append(row);
    }
    if (!matches.length) results.append(el('li', 'aio-empty', 'No matching pages'));
  }

  function openFinder() {
    if (dialog.open) return;
    search.value = '';
    renderResults();
    dialog.showModal();
    search.focus();
  }

  finder.addEventListener('click', openFinder);
  close.addEventListener('click', () => dialog.close());
  search.addEventListener('input', renderResults);
  search.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      results.querySelector('a')?.focus();
    }
  });
  dialog.addEventListener('keydown', event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key) || !event.target.matches('a')) return;
    event.preventDefault();
    const row = event.target.closest('li');
    if (event.key === 'ArrowDown') row.nextElementSibling?.querySelector('a')?.focus();
    else (row.previousElementSibling?.querySelector('a') || search).focus();
  });
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openFinder();
    }
  });

  if (atHome) {
    const sections = [
      ['Customers', 'Find accounts and manage customer records.', [
        'search/report_cust_main.html', 'edit/cust_main.cgi', 'misc/manage_cust_email.html',
      ]],
      ['Packages & services', 'Find subscriptions and manage the service catalog.', [
        'search/report_cust_pkg.html', 'browse/part_pkg.cgi', 'browse/part_svc.cgi',
      ]],
      ['Billing & payments', 'Work with invoices, payment batches, and billing events.', [
        'search/cust_bill.html?OPEN_date', 'search/report_cust_bill.html', 'misc/batch-cust_pay.html',
        'search/pay_batch.cgi', 'search/bill_batch.cgi', 'browse/part_event.html',
      ]],
      ['Tickets', 'Open Request Tracker or manage support assignments.', [
        'rt/', 'rt/Search/Schedule.html', 'rt/Admin/Queues',
      ]],
      ['Templates & notices', 'Edit invoice and message templates or find notice recipients.', [
        'browse/invoice_template.html', 'browse/invoice_conf.html', 'browse/msg_template/email.html',
        'search/report_cust_main.html',
      ]],
      ['Administration', 'Manage settings, access rights, and system activity.', [
        'config/config-view.cgi', 'browse/access_user.html', 'browse/access_group.html', 'search/log.html',
      ]],
    ];
    const grid = el('section', 'aio-grid');
    grid.setAttribute('aria-label', 'Workspaces');
    for (const [title, description, routes] of sections) {
      const shortcuts = routes.map(route => {
        const target = new URL(route, base);
        return pages.find(page => page.url.origin === target.origin &&
          page.url.pathname === target.pathname &&
          (!target.search || page.url.search === target.search));
      }).filter(Boolean);
      if (title === 'Tickets') {
        // An externally configured RT may live outside the Freeside document root.
        const external = config.items.find(item => item.hint === 'Ticketing start page');
        const url = httpUrl(external?.url);
        if (url && !shortcuts.some(item => item.url.href === url.href)) {
          shortcuts.unshift({ ...external, url });
        }
      }
      if (!shortcuts.length) continue;
      const card = el('article', 'aio-card');
      const actions = el('ul');
      for (const item of shortcuts) {
        const row = el('li');
        row.append(itemLink(item));
        actions.append(row);
      }
      card.append(el('h2', '', title), el('p', '', description), actions);
      grid.append(card);
    }
    if (grid.childElementCount) content.querySelector('h1')?.after(grid);
  }

  const selection = content.querySelector('[data-aio-notice-selection]');
  if (selection) {
    const accountPath = new URL('view/cust_main.cgi', base).pathname;
    const byRow = new Map();
    for (const anchor of content.querySelectorAll('td.grid > a[href], td.grid font > a[href]')) {
      const target = httpUrl(anchor.href);
      if (!target || target.origin !== base.origin || target.pathname !== accountPath) continue;
      const account = target.search.slice(1);
      if (!/^[1-9][0-9]{0,9}$/.test(account)) continue;
      const row = anchor.closest('tr');
      if (!byRow.has(row)) byRow.set(row, { account, cell: anchor.closest('td') });
    }
    if (byRow.size) {
      const count = el('span', 'aio-selection-count');
      count.setAttribute('aria-live', 'polite');
      const action = button('Compose notice', 'aio-button aio-primary');
      const clear = button('Clear selection', 'aio-button');
      const selected = new Set();
      const inputs = [];
      function update() {
        count.textContent = selected.size + ' selected on this page';
        action.disabled = clear.disabled = selected.size === 0;
        for (const input of inputs) input.checked = selected.has(input.value);
      }
      for (const { account, cell } of byRow.values()) {
        const input = el('input', 'aio-checkbox');
        input.type = 'checkbox';
        input.value = account;
        input.setAttribute('aria-label', 'Select customer ' + account);
        input.addEventListener('change', () => {
          if (input.checked) selected.add(account);
          else selected.delete(account);
          update();
        });
        inputs.push(input);
        cell.prepend(input);
      }
      clear.addEventListener('click', () => {
        selected.clear();
        update();
      });
      action.addEventListener('click', () => {
        if (!selected.size) return;
        const form = el('form');
        form.action = new URL('misc/email-customers.html', base);
        form.method = 'post';
        for (const [key, value] of [['table', 'cust_main'],
          ['classnums', 'message'], ...Array.from(selected, id => ['custnum', id])]) {
          const input = el('input');
          input.type = 'hidden';
          input.name = key;
          input.value = value;
          form.append(input);
        }
        document.body.append(form);
        form.submit();
        form.remove();
      });
      selection.append(count, action, clear);
      selection.hidden = false;
      update();
      addEventListener('pageshow', update);
    }
  }

  document.documentElement.classList.add('aio-active');
})();
