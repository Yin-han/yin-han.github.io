(() => {
    const siteRoot = new URL('../', document.currentScript.src);
    const menuLinks = [
        ['Home', 'index.html', 'main.svg', '#ff7700'],
        ['About me', 'me.html', 'me.svg', '#d01500'],
        ['life', 'life.html', 'life-menu.png', '#f9545d'],
        ['Projects', 'projects.html', 'projects.svg', '#00487b'],
        ['thoughts', 'thoughts.html', 'brain-menu.png', '#00f0d4']
    ];

    function icon(name) {
        const image = document.createElement('img');
        image.src = new URL('images/' + name, siteRoot).href;
        image.alt = '';
        return image;
    }

    function initMenu() {
        const nav = document.createElement('nav');
        nav.className = 'site-menu';
        nav.setAttribute('aria-label', 'Site navigation');

        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.setAttribute('aria-label', 'Site menu');
        toggle.setAttribute('aria-controls', 'site-menu-links');
        toggle.append(icon('menu.svg'));

        const links = document.createElement('div');
        links.id = 'site-menu-links';
        let menuAnimations = [];

        function setOpen(open, animate = false) {
            menuAnimations.forEach(animation => animation.cancel());
            menuAnimations = [];
            toggle.setAttribute('aria-expanded', String(open));

            if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
                links.hidden = !open;
                return;
            }

            links.hidden = false;
            const origin = toggle.getBoundingClientRect();
            menuAnimations = Array.from(links.children, item => {
                const { left, top } = item.getBoundingClientRect();
                const frames = Array.from({ length: 31 }, (_, index) => {
                    const time = index / 30;
                    // Sample the original easeOutElastic(1, .5) curve.
                    const progress = index === 30 ? 1 : 1 - Math.pow(2, -10 * time) * Math.cos(4 * Math.PI * time);
                    const distance = open ? 1 - progress : progress;
                    return {
                        transform: `translate(${(origin.left - left) * distance}px, ${(origin.top - top) * distance}px)`
                    };
                });
                return item.animate(frames, { duration: 500, fill: 'both' });
            });
            menuAnimations[menuAnimations.length - 1].onfinish = () => setOpen(open);
        }

        for (const [label, page, image, color] of menuLinks) {
            const link = document.createElement('a');
            link.href = new URL(page, siteRoot).href;
            link.setAttribute('aria-label', label);
            link.title = label;
            link.style.setProperty('--menu-color', color);
            link.append(icon(image));
            links.append(link);
        }

        let drag;
        let moved = false;

        toggle.addEventListener('pointerdown', event => {
            if (event.button !== 0) return;
            const { left, top } = nav.getBoundingClientRect();
            drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left, top };
            moved = false;
            toggle.setPointerCapture(event.pointerId);
        });

        function placeMenu(left, top) {
            nav.style.left = Math.max(8, Math.min(left, innerWidth - nav.offsetWidth - 8)) + 'px';
            nav.style.top = Math.max(8, Math.min(top, innerHeight - nav.offsetHeight - 8)) + 'px';
        }

        toggle.addEventListener('pointermove', event => {
            if (drag?.id !== event.pointerId) return;
            const dx = event.clientX - drag.x;
            const dy = event.clientY - drag.y;
            if (!moved && Math.hypot(dx, dy) < 6) return;
            moved = true;
            setOpen(false);
            placeMenu(drag.left + dx, drag.top + dy);
        });

        toggle.addEventListener('lostpointercapture', () => { drag = undefined; });
        toggle.addEventListener('click', event => {
            if (moved && event.detail) return;
            const { left, top } = nav.getBoundingClientRect();
            setOpen(toggle.getAttribute('aria-expanded') !== 'true', true);
            placeMenu(left, top);
        });

        nav.addEventListener('keydown', event => {
            if (event.key !== 'Escape' || links.hidden) return;
            setOpen(false);
            toggle.focus();
        });

        window.addEventListener('resize', () => {
            if (!nav.offsetWidth) return;
            const { left, top } = nav.getBoundingClientRect();
            placeMenu(left, top);
        });

        setOpen(false);
        nav.append(toggle, links);
        document.body.append(nav);

        document.querySelectorAll('.fancy-button').forEach(button => {
            const content = button.innerHTML.trim();
            button.innerHTML = `
                <div class="fancy-flipper">
                    <div class="fancy-front">${content}</div>
                    <div class="fancy-back">${content}</div>
                </div>`;
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initMenu, { once: true });
    } else {
        initMenu();
    }
})();
