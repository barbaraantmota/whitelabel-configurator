import { declareComponent } from "@webflow/react";
import { props } from "@webflow/data-types";
import Configurator from "./Configurator";

// Filename is a permanent component ID — do not rename after sharing.
export default declareComponent(Configurator, {
  name: "Bike Configurator",
  description: "JSON-driven product configurator: live preview, share links, quote summary.",
  options: { ssr: false },
  props: {
    configUrl: props.Text({ name: "Config URL", defaultValue: "" }),
    submitUrl: props.Text({ name: "Submit URL", defaultValue: "" }),
    currency: props.Text({ name: "Currency", defaultValue: "EUR" }),
    locale: props.Text({ name: "Locale", defaultValue: "nl-NL" }),
  },
});