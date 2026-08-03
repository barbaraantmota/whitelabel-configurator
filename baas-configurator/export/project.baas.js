export const BAAS = {
	allowOrigins: ['https://baascycling-nl.webflow.io', 'https://www.baascycling.nl'],

	tags: { collectionId: '6a66fd40900b66cceecc0bba', labelField: 'name' },

	// Models
	variants: {
		collectionId: '6a4cdd41f03749d17ca1ba88',
		field: 'slug',
		labelField: 'name',
		basePriceField: 'price',
		map: {
			'novel-aero': 'aero',
			'novel-gravel': 'gravel',
			'novel-aero-frameset': 'aero-frameset',
			'novel-gravel-frameset': 'gravel-frameset',
		},
		order: ['aero', 'gravel', 'aero-frameset', 'gravel-frameset'],
		labels: {
			aero: 'Novel Aero',
			gravel: 'Novel Gravel',
			'aero-frameset': 'Novel Aero frameset',
			'gravel-frameset': 'Novel Gravel frameset',
		},
		fields: {
			tags: 'tags',
			sublabel: 'spec',
		},
	},

	layouts: { collectionId: '6a6717bd35c4e31140060ecf', idField: 'collection-id', layoutField: 'layout' },

	groups: [
		{
			id: 'frame',
			label: 'Colour',
			layout: 'swatch',
			render: 'layer',
			showName: true,
			requireRender: false,
			collectionId: '6a4cde7999ba51d305dc92d3',
			fields: {
				label: 'name',
				price: 'price-delta',
				availableOn: 'available-on',
				swatch: 'swatch',
				imageByVariant: {
					aero: 'frame---novel-aero',
					gravel: 'frame---novel-gravel',
					'aero-frameset': 'frame---novel-aero',
					'gravel-frameset': 'frame---novel-gravel',
				},
			},
		},

		{
			id: 'cockpit',
			label: 'Seatpost + cockpit',
			layout: 'rows',
			render: 'layer',
			requireRender: false,
			collectionId: '6a4cdf144f28d3e8dc43ffb5',
			fields: {
				label: 'name',
				availableOn: 'available-on',
				sublabel: 'spec',
			},
		},

		{
			id: 'wheels',
			label: 'Wheels',
			layout: 'grid-2',
			render: 'layer',
			requireRender: false,
			collectionId: '6a4ce0cf290fee5e5475a922',
			fields: {
				label: 'name',
				price: 'price-delta',
				image: 'image',
				availableOn: 'available-on',
				tags: 'tags',
				sublabel: 'spec',
			},
		},

		{
			id: 'tyres',
			label: 'Tyres',
			layout: 'grid-2',
			render: 'layer',
			requireRender: false,
			collectionId: '6a4ce136ab15366f5f1e27a8',
			fields: {
				label: 'name',
				price: 'price-delta',
				image: 'image',
				availableOn: 'available-on',
				tags: 'tags',
				sublabel: 'spec',
			},
		},

		{
			id: 'oversized-pulley-wheel',
			label: 'Oversized Pulley Wheels',
			layout: 'grid-2',
			render: 'layer',
			requireRender: false,
			collectionId: '6a675593c17bea61cca301f5',
			fields: {
				label: 'name',
				price: 'price-delta',
				image: 'image',
				availableOn: 'available-on',
				tags: 'tags',
				sublabel: 'spec',
			},
		},

		{
			id: 'frame-sizes',
			label: 'Frame sizes',
			layout: 'grid-2',
			render: 'layer',
			requireRender: false,
			collectionId: '6a4cdfbd070b9db02067d116',
			fields: {
				label: 'name',
				availableOn: 'available-on',
				sublabel: 'description',
				value1: 'value-1',
				value2: 'value-2',
			},
		},

		{
			id: 'carbon-sizes',
			label: 'Carbon sizes',
			layout: 'grid-2',
			render: 'layer',
			requireRender: false,
			collectionId: '6a4cdff1f7e874b0746dbb2a',
			fields: {
				label: 'name',
				availableOn: 'available-on',
				value1: 'value-1',
				value2: 'value-2',
			},
		},

		{
			id: 'saddles',
			label: 'Saddles',
			layout: 'rows',
			render: 'layer',
			requireRender: false,
			collectionId: '6a4ce17513bac66983b1f4d3',
			fields: {
				label: 'name',
				price: 'price-delta',
				image: 'image',
				availableOn: 'available-on',
				tags: 'tags',
			},
		},

		{
			id: 'pedals',
			label: 'Pedals',
			layout: 'rows',
			render: 'layer',
			requireRender: false,
			collectionId: '6a4ce220406317cfdfbfd3a2',
			fields: {
				label: 'name',
				price: 'price',
				availableOn: 'available-on',
				image: 'image',
				tags: 'tags',
			},
		},

		{
			id: 'groupsets',
			label: 'Groupset',
			layout: 'rows',
			render: 'layer',
			requireRender: false,
			collectionId: '6a4ce03d70625724f31c21e0',
			fields: {
				label: 'name',
				price: 'price-delta',
				availableOn: 'available-on',
				tags: 'tags',
			},
		},

		{
			id: 'add-ons',
			label: 'Extra options',
			layout: 'rows',
			render: 'layer',
			requireRender: false,
			collectionId: '6a4ce260e67e0d5578a9e24a',
			fields: {
				label: 'name',
				price: 'price',
				availableOn: 'available-on',
				image: 'image',
				sublabel: 'spec-2',
				radio: 'radio-option',
			},
		},
	],

	preview: {
		type: 'imageStack',
		layers: ['frame'],
	},
};
