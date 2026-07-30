document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-site-nav]').forEach((nav) => {
    const toggle = nav.querySelector('[data-menu-toggle]');
    const checkbox = nav.querySelector('[data-menu-checkbox]');
    const menu = nav.querySelector('[data-menu]');
    if (!toggle || !checkbox || !menu) return;

    const setOpen = (open) => {
      checkbox.checked = open;
      menu.classList.toggle('is-open', open);
      toggle.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute(
        'aria-label',
        open ? 'Close navigation menu' : 'Open navigation menu',
      );
    };

    checkbox.addEventListener('change', () => {
      setOpen(checkbox.checked);
    });

    menu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setOpen(false));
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
      if (window.innerWidth > 900) setOpen(false);
    });
  });
});
