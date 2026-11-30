// Registrér indlæsningskrogen (bruges med: node --import ./scripts/balance/loader.js …).
import { register } from 'node:module';
register('./hooks.js', import.meta.url);
