import { crearApp } from './http/app.ts';

// Un único Worker: sirve el frontend estático (assets) y la API en /api.
export default crearApp();
