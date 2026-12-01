import React from 'react';
import { declareComponent } from '@webflow/react';
import { props } from '@webflow/data-types';
import Customizer from './Customizer';

export default declareComponent(Customizer, {
	name: 'Product Configurator',
	description: 'JSON-driven product configurator',
	props: {
		configUrl: props.Text({
			name: 'Config URL',
			defaultValue: '',
		}),
		shopifyShop: props.Text({
			name: 'Shopify shop',
			defaultValue: '',
		}),
		shopifyVariantId: props.Text({
			name: 'Shopify variant ID',
			defaultValue: '',
		}),
		currency: props.Text({ name: 'Currency', defaultValue: 'EUR' }),
		locale: props.Text({ name: 'Locale', defaultValue: 'nl-NL' }),
	},
});
