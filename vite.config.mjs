import {defineConfig} from 'vite';
import {securityHeaders} from './lib/security-headers.mjs';
export default defineConfig(({mode})=>({build:{outDir:mode==='pages'?'dist-pages':'dist'},preview:{headers:securityHeaders}}));
