import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/**
 * Node 20+/22+/26+ ESM loader hook allowing Vite-style extensionless relative
 * imports (`./foo` -> `./foo.js`) during `node --test`.
 */
export async function resolve(specifier, context, nextResolve) {
  if (
    (specifier.startsWith('./') || specifier.startsWith('../')) &&
    !path.extname(specifier) &&
    context.parentURL?.startsWith('file:')
  ) {
    const candidate = path.resolve(path.dirname(fileURLToPath(context.parentURL)), `${specifier}.js`);
    if (fs.existsSync(candidate)) {
      return { url: pathToFileURL(candidate).href, shortCircuit: true };
    }
  }
  return nextResolve(specifier, context);
}
