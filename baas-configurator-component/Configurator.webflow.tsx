import React from 'react';
import { declareComponent } from '@webflow/react';
import { props } from '@webflow/data-types';
import Customizer from './Customizer';
import './core/styles/configurator.css';

export default declareComponent(Customizer, {
	name: 'Bike Configurator',
	description: 'JSON-driven product configurator: live preview, share links, quote summary.',
	options: { ssr: false },
	props: {
		configUrl: props.Text({
			name: 'Config URL',
			defaultValue: 'https://baascycling-v2.baascycling.workers.dev/config',
		}),
		submitUrl: props.Text({ name: 'Submit URL', defaultValue: '' }),
		currency: props.Text({ name: 'Currency', defaultValue: 'EUR' }),
		locale: props.Text({ name: 'Locale', defaultValue: 'nl-NL' }),
	},
});
