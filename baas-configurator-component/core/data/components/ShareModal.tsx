import React, { useEffect, useState } from 'react';

/**
 * ShareModal — Save/Share dialog (Figma 2245-6100 / 2245-7152).
 * Same structure for both; `kind` switches the copy. The configuration
 * URL is shown read-only with a copy action, plus social share targets.
 */

export interface ShareModalProps {
	open: boolean;
	kind: 'save' | 'share';
	url: string;
	onClose: () => void;
	/** Override the default copy per kind if needed. */
	title?: string;
	subtitle?: string;
	socialTitle?: string;
}

const COPY = {
	save: {
		title: 'Save your build',
		subtitle: 'Your configuration lives in this link. Save it to pick up right where you left off.',
		socialTitle: 'Share with friends',
	},
	share: {
		title: 'Share your build',
		subtitle: 'Send your configuration to a friend, or get a second opinion before you buy.',
		socialTitle: 'Share to',
	},
};

function CopyIcon() {
	return (
		<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<rect x="9" y="9" width="12" height="12" rx="2" stroke="currentColor" strokeWidth="1.8" />
			<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="1.8" />
		</svg>
	);
}
function CloseIcon() {
	return (
		<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
		</svg>
	);
}
function WhatsAppIcon() {
	return (
		<svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
			<path
				d="M0 32L2.24933 23.7827C0.861331 21.3773 0.132 18.6507 0.133333 15.8547C0.137333 7.11333 7.25065 0 15.9906 0C20.232 0.00133333 24.2133 1.65333 27.2079 4.65067C30.2013 7.648 31.8493 11.632 31.8479 15.8693C31.8439 24.612 24.7306 31.7253 15.9906 31.7253C13.3373 31.724 10.7226 31.0587 8.40665 29.7947L0 32ZM8.79598 26.924C11.0306 28.2507 13.164 29.0453 15.9853 29.0467C23.2493 29.0467 29.1666 23.1347 29.1706 15.8667C29.1733 8.584 23.2839 2.68 15.996 2.67733C8.72665 2.67733 2.81333 8.58933 2.81066 15.856C2.80933 18.8227 3.67866 21.044 5.13866 23.368L3.80666 28.232L8.79598 26.924ZM23.9786 19.6387C23.8799 19.4733 23.6159 19.3747 23.2186 19.176C22.8226 18.9773 20.8746 18.0187 20.5106 17.8867C20.148 17.7547 19.884 17.688 19.6186 18.0853C19.3546 18.4813 18.5946 19.3747 18.364 19.6387C18.1333 19.9027 17.9013 19.936 17.5053 19.7373C17.1093 19.5387 15.832 19.1213 14.3186 17.7707C13.1413 16.72 12.3453 15.4227 12.1146 15.0253C11.884 14.6293 12.0906 14.4147 12.288 14.2173C12.4666 14.04 12.684 13.7547 12.8826 13.5227C13.084 13.2933 13.1493 13.128 13.2826 12.8627C13.4146 12.5987 13.3493 12.3667 13.2493 12.168C13.1493 11.9707 12.3573 10.02 12.028 9.22667C11.7053 8.45467 11.3786 8.55867 11.136 8.54667L10.376 8.53333C10.112 8.53333 9.68264 8.632 9.31998 9.02933C8.95731 9.42667 7.93332 10.384 7.93332 12.3347C7.93332 14.2853 9.35331 16.1693 9.55064 16.4333C9.74931 16.6973 12.344 20.7 16.3186 22.416C17.264 22.824 18.0026 23.068 18.5773 23.2507C19.5266 23.552 20.3906 23.5093 21.0733 23.408C21.8346 23.2947 23.4173 22.4493 23.7479 21.524C24.0786 20.5973 24.0786 19.804 23.9786 19.6387Z"
				fill="#25D366"
			/>
		</svg>
	);
}
function FacebookIcon() {
	return (
		<svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
			<g clip-path="url(#clip0_2390_8067)">
				<path
					d="M32 16C32 7.16352 24.8365 0 16 0C7.16352 0 0 7.16352 0 16C0 23.5034 5.16608 29.7997 12.135 31.529V20.8896H8.83584V16H12.135V13.8931C12.135 8.44736 14.5997 5.9232 19.9462 5.9232C20.96 5.9232 22.7091 6.12224 23.4246 6.32064V10.7526C23.047 10.713 22.391 10.6931 21.5763 10.6931C18.953 10.6931 17.9392 11.687 17.9392 14.2707V16H23.1654L22.2675 20.8896H17.9392V31.8829C25.8618 30.9261 32.0006 24.1805 32.0006 16H32Z"
					fill="#0866FF"
				/>
				<path
					d="M22.2676 20.8897L23.1655 16.0001H17.9393V14.2709C17.9393 11.6872 18.9531 10.6933 21.5764 10.6933C22.3911 10.6933 23.0471 10.7131 23.4247 10.7528V6.32078C22.7092 6.12174 20.9601 5.92334 19.9463 5.92334C14.5998 5.92334 12.1351 8.4475 12.1351 13.8933V16.0001H8.83594V20.8897H12.1351V31.5291C13.3729 31.8363 14.6676 32.0001 16.0001 32.0001C16.6561 32.0001 17.3031 31.9598 17.9387 31.883V20.8897H22.267H22.2676Z"
					fill="white"
				/>
			</g>
			<defs>
				<clipPath id="clip0_2390_8067">
					<rect width="32" height="32" fill="white" />
				</clipPath>
			</defs>
		</svg>
	);
}
function XIcon() {
	return (
		<svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
			<path
				d="M24.4357 2.53857H28.9337L19.1069 13.7699L30.6673 29.0532H21.6156L14.526 19.784L6.41391 29.0532H1.91323L12.4239 17.04L1.33398 2.53857H10.6155L17.0238 11.011L24.4357 2.53857ZM22.8571 26.3609H25.3494L9.26118 5.08942H6.5866L22.8571 26.3609Z"
				fill="black"
			/>
		</svg>
	);
}
function MailIcon() {
	return (
		<svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
			<path
				fill-rule="evenodd"
				clip-rule="evenodd"
				d="M5.33415 6.66667C4.59777 6.66667 4.00082 7.26362 4.00082 8V8.60084L15.3384 15.8053C15.5371 15.9291 15.7666 15.9947 16.0008 15.9947C16.235 15.9947 16.4645 15.9291 16.6633 15.8053C16.6643 15.8047 16.6653 15.8041 16.6663 15.8034L28.0008 8.60084V8C28.0008 7.26362 27.4039 6.66667 26.6675 6.66667H5.33415ZM30.6675 9.31089V8C30.6675 5.79086 28.8766 4 26.6675 4H5.33415C3.12501 4 1.33415 5.79086 1.33415 8V9.31083C1.33393 9.325 1.33393 9.33917 1.33415 9.35332V24C1.33415 26.2091 3.12501 28 5.33415 28H26.6675C28.8766 28 30.6675 26.2091 30.6675 24V9.35326C30.6677 9.33915 30.6677 9.32502 30.6675 9.31089ZM28.0008 11.7604L18.0821 18.0632C17.4583 18.4541 16.737 18.6613 16.0008 18.6613C15.2647 18.6613 14.5434 18.4541 13.9196 18.0632L13.9124 18.0587L4.00082 11.7604V24C4.00082 24.7364 4.59777 25.3333 5.33415 25.3333H26.6675C27.4039 25.3333 28.0008 24.7364 28.0008 24V11.7604Z"
				fill="#4172E5"
			/>
		</svg>
	);
}

export default function ShareModal({ open, kind, url, onClose, title, subtitle, socialTitle }: ShareModalProps) {
	const [copied, setCopied] = useState(false);
	const copy = COPY[kind];

	useEffect(() => {
		if (!open) return;
		const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
		document.addEventListener('keydown', onKey);
		return () => document.removeEventListener('keydown', onKey);
	}, [open, onClose]);

	useEffect(() => {
		if (!open) setCopied(false);
	}, [open]);

	if (!open) return null;

	const copyUrl = (): void => {
		navigator.clipboard
			?.writeText(url)
			.then(() => setCopied(true))
			.catch(() => {});
	};

	const enc = encodeURIComponent(url);
	const socials = [
		{ label: 'WhatsApp', href: `https://wa.me/?text=${enc}`, icon: <WhatsAppIcon /> },
		{ label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${enc}`, icon: <FacebookIcon /> },
		{ label: 'X', href: `https://twitter.com/intent/tweet?url=${enc}`, icon: <XIcon /> },
		{ label: 'Email', href: `mailto:?subject=${encodeURIComponent('My BAAS build')}&body=${enc}`, icon: <MailIcon /> },
	];

	return (
		<div
			className="cfg-root cfg-modal"
			role="dialog"
			aria-modal="true"
			aria-label={title ?? copy.title}
			onClick={(e) => e.target === e.currentTarget && onClose()}
		>
			<div className="cfg-modal__card">
				<button type="button" className="cfg-modal__close" aria-label="Close" onClick={onClose}>
					<CloseIcon />
				</button>

				<div className="cfg-modal__content">
					<div className="cfg-modal__header">
						<p className="cfg-modal__title">{title ?? copy.title}</p>
						<p className="cfg-modal__subtitle">{subtitle ?? copy.subtitle}</p>
					</div>

					<button type="button" className="cfg-modal__url" onClick={copyUrl} title="Copy link">
						<span className="cfg-modal__url-text">{url}</span>
						<span className="cfg-modal__url-icon">{copied ? '✓' : <CopyIcon />}</span>
					</button>
					{copied && <span className="cfg-modal__copied">Link copied</span>}
				</div>

				<div className="cfg-modal__content">
					<p className="cfg-modal__social-title">{socialTitle ?? copy.socialTitle}</p>
					<div className="cfg-modal__socials">
						{socials.map((s) => (
							<a
								key={s.label}
								className="cfg-modal__social"
								href={s.href}
								target="_blank"
								rel="noopener noreferrer"
								aria-label={`Share via ${s.label}`}
							>
								{s.icon}
							</a>
						))}
					</div>
				</div>
			</div>
		</div>
	);
}
