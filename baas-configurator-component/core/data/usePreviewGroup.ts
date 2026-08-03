import { useEffect, useState } from 'react';

/**
 * usePreviewGroup — tracks which preview-supported option group is currently
 * "in view" inside the form's internal scroll container.
 *
 * Groups opt in by rendering a wrapper with data-preview-group="<groupId>".
 * The observer treats the band ~25% from the top of the scroll container as
 * the activation line, matching natural reading position while scrolling.
 *
 * Returns the active group id (or null before the first intersection).
 * `resetKey` retriggers observation when the observed elements change
 * (e.g. tab switch remounts groups).
 */

export function usePreviewGroup(
	rootRef: React.RefObject<HTMLElement | null>,
	supportedIds: string[],
	resetKey: unknown,
	rootMargin = '-15% 0px -55% 0px',
): string | null {
	const [active, setActive] = useState<string | null>(null);

	useEffect(() => {
		// The observed set changed (tab switch remounts groups): drop the stale
		// active group so the preview falls back to the live default until a
		// supported group actually enters the activation band. Keep-last only
		// applies WITHIN one observed set (scroll gaps), never across tabs.
		setActive(null);

		const rootEl = rootRef.current;
		if (!rootEl || typeof IntersectionObserver === 'undefined') return;

		// Desktop: the form is its own scroll container → observe against it.
		// Mobile: the form has overflow visible and the PAGE scrolls → a
		// non-scrolling root never re-fires, so observe against the viewport.
		const style = window.getComputedStyle(rootEl);
		const isScrollContainer = /(auto|scroll)/.test(style.overflowY) && rootEl.scrollHeight > rootEl.clientHeight;
		const root = isScrollContainer ? rootEl : null;

		const els = Array.from(rootEl.querySelectorAll<HTMLElement>('[data-preview-group]')).filter((el) =>
			supportedIds.includes(el.dataset.previewGroup || ''),
		);
		if (els.length === 0) return;

		const ratios = new Map<string, number>();

		const observer = new IntersectionObserver(
			(entries) => {
				for (const e of entries) {
					const id = (e.target as HTMLElement).dataset.previewGroup!;
					ratios.set(id, e.isIntersecting ? e.intersectionRatio : 0);
				}
				// Active = the intersecting supported group that appears LAST in
				// document order (bottommost in the activation band): when a new
				// group enters the band while the previous one's tail is still in
				// it, the new group takes over immediately — the preview switches
				// as soon as the next section arrives instead of waiting for the
				// old one to fully leave.
				for (const el of [...els].reverse()) {
					const id = el.dataset.previewGroup!;
					if ((ratios.get(id) ?? 0) > 0) {
						setActive(id);
						return;
					}
				}
				// none intersecting → keep the previous active (fallback behavior)
			},
			{
				root,
				rootMargin,
				threshold: [0, 0.01, 0.25, 0.5],
			},
		);

		els.forEach((el) => observer.observe(el));
		return () => observer.disconnect();
		// rootRef.current in deps: refs don't trigger renders themselves, but the
		// Customizer re-renders when config loads (mounting the form), and this
		// makes the effect re-run at that moment instead of staying detached.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [rootRef.current, resetKey, supportedIds.join(','), rootMargin]);

	return active;
}
