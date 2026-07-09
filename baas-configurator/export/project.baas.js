// project.baas.js — BAAS bike configurator (rebuilt CMS, new IDs/slugs).
// Availability slug is now "available-on" across all collections.

export const BAAS = {
  allowOrigins: [
    "https://baascycling-nl.webflow.io",
    "https://www.baascycling.nl",
  ],

  //Models
  variants: {
    collectionId: "6a4cdd41f03749d17ca1ba88",
    field: "slug",
    labelField: "name",
    basePriceField: "price",
    map: { "novel-aero": "aero", "novel-gravel": "gravel" },
    order: ["aero", "gravel"],
    labels: { aero: "Novel Aero", gravel: "Novel Gravel" },
  },

  groups: [
    {
      id: "frame", label: "Colour", render: "layer", showName: true, requireRender: false,
      collectionId: "6a4cde7999ba51d305dc92d3", // Colours
      fields: {
        label: "name", price: "price-delta", availableOn: "available-on", swatch: "swatch",
        imageByVariant: { aero: "frame---novel-aero", gravel: "frame---novel-gravel" },
      },
    },
    {
      id: "cockpit", label: "Seatpost + cockpit", render: "layer", requireRender: false,
      collectionId: "6a4cdf144f28d3e8dc43ffb5", // Cockpit & seatposts  (no image fields now)
      fields: { label: "name", price: "price-delta", availableOn: "available-on" },
    },
    {
      id: "wheels", label: "Wheels", render: "layer", requireRender: false,
      collectionId: "6a4ce0cf290fee5e5475a922", // Wheels  (no image fields now)
      fields: { label: "name", price: "price-delta", availableOn: "available-on" },
    },
    {
      id: "frame-sizes", label: "Frame sizes", render: "layer", requireRender: false,
      collectionId: "6a4cdfbd070b9db02067d116", // Frame sizes
      fields: {
        label: "name", price: "price-delta", availableOn: "available-on",
        heightMin: "height-min-cm", heightMax: "height-max-cm",
      },
    },
    {
      id: "saddles", label: "Saddles", render: "layer", requireRender: false,
      collectionId: "6a4ce17513bac66983b1f4d3", // Saddles
      fields: { label: "name", price: "price-delta", availableOn: "available-on" },
    },
    {
      id: "pedals", label: "Pedals", render: "layer", requireRender: false,
      collectionId: "6a4ce220406317cfdfbfd3a2",
      fields: { label: "name", price: "price", availableOn: "available-on" },
    },
    {
      id: "groupsets", label: "Groupset", render: "layer", requireRender: false,
      collectionId: "6a4ce03d70625724f31c21e0",
      fields: { label: "name", price: "price-delta", availableOn: "available-on" },
    },
    {
      id: "bartape", label: "Handlebar tape", render: "layer", requireRender: false,
      collectionId: "6a4ce1d824d5ad531fd17b43",
      fields: { label: "name", price: "price", availableOn: "available-on" },
    },
  ],

  preview: { type: "imageStack", layers: ["frame"] },
};