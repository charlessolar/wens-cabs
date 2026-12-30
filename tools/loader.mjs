
import { registerHooks } from 'node:module';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file:')) {
      const u = fileURLToPath(new URL(specifier, context.parentURL));
      if (!fs.existsSync(u) && fs.existsSync(u + '.ts')) return next(specifier + '.ts', context);
    }
    return next(specifier, context);
  }
});
