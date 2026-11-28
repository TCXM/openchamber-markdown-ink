import { readFile, readdir, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const { metafile } = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  outfile: 'panel/main.js',
  metafile: true,
});

const dependencies = new Set();
for (const path of Object.keys(metafile.inputs)) {
  const name = /^node_modules\/(@[^/]+\/[^/]+|[^/]+)\//.exec(path)?.[1];
  if (name) dependencies.add(name);
}

const notices = await Promise.all([...dependencies].sort().map(async name => {
  const directory = `node_modules/${name}`;
  const { version } = JSON.parse(await readFile(`${directory}/package.json`, 'utf8'));
  const files = (await readdir(directory)).filter(file => /^(license|notice)([.-]|$)/i.test(file)).sort();
  if (!files.length) throw new Error(`No license file found for ${name}`);
  const texts = await Promise.all(files.map(file => readFile(`${directory}/${file}`, 'utf8')));
  return `## ${name} ${version}\n\n${texts.map(text => text.trim()).join('\n\n')}`;
}));

await writeFile('THIRD_PARTY_LICENSES.txt', `Licenses for bundled dependencies\n\n${notices.join('\n\n')}\n`);
