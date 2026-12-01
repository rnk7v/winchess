import test from 'node:test';import assert from 'node:assert/strict';
import {securityHeaders,pagesHeaders} from '../lib/security-headers.mjs';
test('Pages headers match shared preview/native header contract',()=>{for(const [k,v] of Object.entries(securityHeaders))assert.ok(pagesHeaders().includes(`  ${k}: ${v}\n`));});
test('CSP denies external origins and permits local WebAssembly and workers',()=>{const c=securityHeaders['Content-Security-Policy'];assert.ok(c.includes("default-src 'none'"));assert.ok(c.includes("script-src 'self' 'wasm-unsafe-eval' blob:"));assert.ok(c.includes("worker-src 'self' blob:"));assert.ok(!c.includes("'unsafe-eval'"));assert.ok(!c.includes("'unsafe-inline'"));});
test('isolation and frame protection present',()=>{assert.equal(securityHeaders['Cross-Origin-Opener-Policy'],'same-origin');assert.equal(securityHeaders['Cross-Origin-Embedder-Policy'],'require-corp');assert.equal(securityHeaders['X-Frame-Options'],'DENY');});
