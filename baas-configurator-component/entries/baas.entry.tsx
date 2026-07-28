import React from 'react';
import { createRoot } from 'react-dom/client';
import Customizer from '../Customizer';
import '../core/styles/configurator.css';

const el = document.getElementById('baas-configurator');
if (el) createRoot(el).render(<Customizer />);
