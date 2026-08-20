document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-site-nav]').forEach((nav) => {
    const toggle = nav.querySelector('[data-menu-toggle]');
    const menu = nav.querySelector('[data-menu]');
    if (!toggle || !menu) return;

    const setOpen = (open) => {
      menu.classList.toggle('is-open', open);
      toggle.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute(
        'aria-label',
        open ? 'Close navigation menu' : 'Open navigation menu',
      );
    };

    toggle.addEventListener('click', () => {
      setOpen(!menu.classList.contains('is-open'));
    });

    menu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', (event) => {
        setOpen(false);

        const destination = new URL(link.href, window.location.href);
        if (!destination.hash) return;

        const targetId = decodeURIComponent(destination.hash.slice(1));
        const target = document.getElementById(targetId);
        if (!target) return;

        event.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        window.history.pushState(null, '', destination.hash);
      });
    });

    document.addEventListener('click', (event) => {
      if (!nav.contains(event.target)) setOpen(false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        toggle.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 1350) setOpen(false);
    });
  });

  // When arriving from Press, Privacy, or Terms, apply the homepage section
  // after layout is ready instead of relying only on the browser's initial jump.
  if (window.location.hash) {
    const targetId = decodeURIComponent(window.location.hash.slice(1));
    const target = document.getElementById(targetId);
    if (target) {
      window.requestAnimationFrame(() => {
        target.scrollIntoView({ behavior: 'auto', block: 'start' });
      });
    }
  }
});
