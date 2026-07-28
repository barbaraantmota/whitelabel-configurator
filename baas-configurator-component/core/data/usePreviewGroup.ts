import { useEffect, useState } from 'react';

export function usePreviewGroup(rootRef: React.RefObject<HTMLElement | null>, supportedIds: string[], resetKey: unknown): string | null {
	const [active, setActive] = useState<string | null>(null);

	useEffect(() => {
		setActive(null);

		const root = rootRef.current;
		if (!root || typeof IntersectionObserver === 'undefined') return;

		const els = Array.from(root.querySelectorAll<HTMLElement>('[data-preview-group]')).filter((el) =>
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
				for (const el of els) {
					const id = el.dataset.previewGroup!;
					if ((ratios.get(id) ?? 0) > 0) {
						setActive(id);
						return;
					}
				}
			},
			{
				root,
				rootMargin: '-40% 0px -55% 0px',
				threshold: [0, 0.01, 0.25, 0.5],
			},
		);

		els.forEach((el) => observer.observe(el));
		return () => observer.disconnect();
	}, [rootRef.current, resetKey, supportedIds.join(',')]);

	return active;
}
