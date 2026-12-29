const quiet = matchMedia('(prefers-reduced-motion: reduce)');

function updateWorkReturn() {
  const anchor = location.pathname.includes('/new-zealand/')
    ? (/^#(?:films|fjord-original-sound|waterfall-moments)/.test(location.hash) ? 'videos' : 'travel-tools')
    : /\/(?:multi-agent|games)\//.test(location.pathname)
      ? 'interactive'
      : location.pathname.includes('/p/jian-zhouqi/')
        ? 'videos'
        : '';
  if (anchor) {
    document.querySelectorAll('.inline-crumb a[href^="/works/"]').forEach((link) => {
      link.href = `/works/#${anchor}`;
    });
  }
}
updateWorkReturn();
addEventListener('hashchange', updateWorkReturn);

/* Mobile navigation menus */
const menus = [...document.querySelectorAll('.mobile-navigation, .home-menu')];
addEventListener('click', (event) =>
  menus.forEach((menu) => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  })
);
addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    menus.forEach((menu) => {
      if (menu.open) {
        menu.open = false;
        menu.querySelector('summary')?.focus();
      }
    });
  }
});

/* Back to top */
document.querySelectorAll('[data-back-to-top]').forEach((button) =>
  button.addEventListener('click', () =>
    window.scrollTo({ top: 0, behavior: quiet.matches ? 'instant' : 'smooth' })
  )
);

/* Wide focus reading toggle (collapse right TOC -> 1100px centered prose) */
const wideKey = 'uncia-wide-reading';
function applyWideMode(enabled) {
  document.body.classList.toggle('is-wide-reading', enabled);
  document.querySelectorAll('[data-wide-toggle]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(enabled));
  });
}
try {
  if (localStorage.getItem(wideKey) === '1' && document.querySelector('[data-wide-toggle]')) {
    applyWideMode(true);
  }
} catch {}
document.addEventListener('click', (event) => {
  const btn = event.target.closest?.('[data-wide-toggle]');
  if (!btn) return;
  const next = !document.body.classList.contains('is-wide-reading');
  applyWideMode(next);
  try {
    if (next) localStorage.setItem(wideKey, '1');
    else localStorage.removeItem(wideKey);
  } catch {}
});

/* Inject one-click copy buttons on code blocks */
function enhanceCodeBlocks() {
  document.querySelectorAll('.prose pre, .vault-prose pre').forEach((pre) => {
    if (pre.querySelector('.code-copy-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy-btn';
    btn.textContent = '复制代码';
    btn.addEventListener('click', async () => {
      const code = pre.querySelector('code')?.textContent ?? pre.textContent ?? '';
      try {
        await navigator.clipboard.writeText(code.trimEnd());
        btn.textContent = '已复制';
        btn.classList.add('is-copied');
        setTimeout(() => {
          btn.textContent = '复制代码';
          btn.classList.remove('is-copied');
        }, 1800);
      } catch {
        btn.textContent = '复制失败';
        setTimeout(() => { btn.textContent = '复制代码'; }, 1800);
      }
    });
    pre.append(btn);
  });
}
enhanceCodeBlocks();

/* Reading progress bar + TOC scroll-spy + smart header auto-hide on article scroll */
let frame = 0;
let lastScrollY = window.scrollY;

function updateReading() {
  frame = 0;
  const y = window.scrollY;
  const isArticle = document.body.dataset.pageKind === 'article';

  /* Smart topbar auto-hide on article pages when scrolling down */
  const header = document.querySelector('.masthead, .site-header, .vault-topbar');
  const menuOpen = menus.some((m) => m.open);
  if (isArticle && header && !menuOpen) {
    if (y < 80) {
      document.body.classList.remove('header-hidden');
    } else if (y - lastScrollY > 10 && y > 140) {
      document.body.classList.add('header-hidden');
    } else if (lastScrollY - y > 8) {
      document.body.classList.remove('header-hidden');
    }
  } else {
    document.body.classList.remove('header-hidden');
  }
  lastScrollY = y;

  const body = document.querySelector('[data-reading-body]');
  const progress = document.querySelector('[data-reading-progress]');
  const bar = document.querySelector('[data-reading-progress-bar]');
  if (!body || body.closest('[hidden]')) {
    if (bar) bar.style.width = '0%';
    return;
  }

  const rect = body.getBoundingClientRect();
  const start = rect.top + y;
  const ratio = Math.max(0, Math.min(1, (y - start + innerHeight * 0.25) / Math.max(1, rect.height - innerHeight * 0.65)));
  const value = Math.round(ratio * 100);
  if (progress) progress.value = value;
  if (bar) bar.style.width = `${value}%`;
  const label = document.querySelector('[data-reading-percent]');
  if (label) label.textContent = `${value}%`;

  const links = [...document.querySelectorAll('[data-article-toc] a, [data-article-toc] button')].filter(
    (link) => link.getClientRects().length
  );
  let selected = links[0];
  for (const link of links) {
    const id = link.dataset.heading || (link.hash ? decodeURIComponent(link.hash.slice(1)) : '');
    const heading = id ? document.getElementById(id) : null;
    if (heading && heading.getBoundingClientRect().top < innerHeight * 0.32) {
      selected = link;
    }
  }
  for (const link of links) {
    link.classList.toggle('is-current', link === selected);
    if (link === selected) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

const schedule = () => {
  if (!frame) frame = requestAnimationFrame(updateReading);
};

addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', schedule);
addEventListener('article-rendered', () => {
  enhanceCodeBlocks();
  schedule();
});
addEventListener('pageshow', schedule);
addEventListener('pagehide', () => {
  cancelAnimationFrame(frame);
  frame = 0;
});
updateReading();
