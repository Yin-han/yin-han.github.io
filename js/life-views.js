(() => {
	const tabs = document.querySelector('.life-view-tabs');
	const stackTab = document.getElementById('life-stack-tab');
	const gridTab = document.getElementById('life-grid-tab');
	const stackPanel = document.getElementById('life-stack-panel');
	const gridPanel = document.getElementById('life-grid-panel');
	const grid = gridPanel.querySelector('.life-grid');

	// Read the original slides before StackSlider rearranges them.
	for (const slide of document.getElementById('st-stack').children) {
		const card = document.createElement('li');
		const link = slide.querySelector('a').cloneNode(true);
		link.append(slide.querySelector('.st-title').cloneNode(true));
		card.append(link);
		grid.append(card);
	}

	const observer = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
		for (const { target, isIntersecting } of entries) {
			if (!isIntersecting || gridPanel.hidden) continue;
			target.classList.add('is-revealing');
			observer.unobserve(target);
		}
	}, { threshold: 0.15 });

	function selectTab(tab) {
		const showGrid = tab === gridTab;
		stackTab.setAttribute('aria-selected', String(!showGrid));
		gridTab.setAttribute('aria-selected', String(showGrid));
		stackTab.tabIndex = showGrid ? -1 : 0;
		gridTab.tabIndex = showGrid ? 0 : -1;
		stackPanel.hidden = showGrid;
		gridPanel.hidden = !showGrid;

		if (observer) {
			observer.disconnect();
			for (const card of grid.children) {
				card.classList.remove('is-revealing');
				if (showGrid) observer.observe(card);
			}
		}

		if (!showGrid) window.dispatchEvent(new Event('resize'));
	}

	for (const tab of [stackTab, gridTab]) {
		tab.addEventListener('click', () => selectTab(tab));
		tab.addEventListener('keydown', event => {
			const nextTab = {
				ArrowLeft: tab === stackTab ? gridTab : stackTab,
				ArrowRight: tab === stackTab ? gridTab : stackTab,
				Home: stackTab,
				End: gridTab
			}[event.key];
			if (!nextTab) return;
			event.preventDefault();
			selectTab(nextTab);
			nextTab.focus();
		});
	}

	tabs.hidden = false;
})();
