import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { build } from 'esbuild';

const [flag, destination] = process.argv.slice(2);
const library = flag === '--library' && destination;
if (flag && !library) throw new Error('Usage: npm run build -- --library /path/to/new/install-folder');
const output = library ? resolve(destination) : '.';
if (library) {
  const location = relative(process.cwd(), output);
  if (!isAbsolute(location) && !location.startsWith(`..${sep}`)) {
    throw new Error('Build the install package outside the live extension folder.');
  }
  await mkdir(output);
  await mkdir(join(output, 'panel'));
  await mkdir(join(output, 'docs/screenshots'), { recursive: true });
  for (const file of ['package.json', 'README.md', 'panel/index.html', 'panel/library.html', 'panel/notebook.svg',
    'panel/style.css', 'panel/library.css', 'docs/screenshots/light.png', 'docs/screenshots/dark.png']) {
    await copyFile(file, join(output, file));
  }
}

const { metafile } = await build({
  entryPoints: ['src/main.js', 'src/library.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  outdir: join(output, 'panel'),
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

await writeFile(join(output, 'THIRD_PARTY_LICENSES.txt'), `Licenses for bundled dependencies\n\n${notices.join('\n\n')}\n`);
