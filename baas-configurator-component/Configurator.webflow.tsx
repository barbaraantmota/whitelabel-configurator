import React from 'react';
import { declareComponent } from '@webflow/react';
import { props } from '@webflow/data-types';
import Customizer from './Customizer';

export default declareComponent(Customizer, {
	name: 'Bike Configurator',
	description: 'JSON-driven product configurator',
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
