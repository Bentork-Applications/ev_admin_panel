import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

const extensions = ['.js', '.jsx', '.json'];

export async function resolve(specifier, context, nextResolve) {
  // Support extensionless relative imports
  if (specifier.startsWith('.') || specifier.startsWith('/')) {
    const parentURL = context.parentURL ? fileURLToPath(context.parentURL) : process.cwd();
    const parentDir = path.dirname(parentURL);
    const resolvedPath = path.resolve(parentDir, specifier);

    // If it's a file with extension
    if (fs.existsSync(resolvedPath) && fs.statSync(resolvedPath).isFile()) {
      return {
        url: pathToFileURL(resolvedPath).href,
        shortCircuit: true
      };
    }

    // Try adding extensions
    for (const ext of extensions) {
      const candidate = resolvedPath + ext;
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return {
          url: pathToFileURL(candidate).href,
          shortCircuit: true
        };
      }
    }

    // Try index files
    for (const ext of extensions) {
      const candidate = path.join(resolvedPath, 'index' + ext);
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return {
          url: pathToFileURL(candidate).href,
          shortCircuit: true
        };
      }
    }
  }

  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.endsWith('.css')) {
    return {
      format: 'module',
      source: 'export default {};',
      shortCircuit: true
    };
  }

  if (url.endsWith('.svg') || url.endsWith('.png') || url.endsWith('.jpg')) {
    return {
      format: 'module',
      source: 'export default "mock-asset";',
      shortCircuit: true
    };
  }

  if (url.endsWith('.jsx')) {
    const filePath = fileURLToPath(url);
    const rawSource = fs.readFileSync(filePath, 'utf8');
    const transformed = esbuild.transformSync(rawSource, {
      loader: 'jsx',
      format: 'esm',
      jsx: 'transform',
      sourcefile: filePath
    });

    return {
      format: 'module',
      source: transformed.code,
      shortCircuit: true
    };
  }

  return nextLoad(url, context);
}
