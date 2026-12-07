import {createHash, randomInt} from 'node:crypto';
import path from 'node:path';

// Seeded ordering for `--randomize`.
//
// Every item is ordered by a hash of the seed and the item's stable
// identity, rather than by shuffling the selected items. This means the
// relative order of any subset (a single file, a single shard, or the
// tests selected by `--match`) is the same as in a full run with the same
// seed, and the order does not depend on the order in which items were
// selected or on any previously cached state.
//
// Identities are based on paths relative to the project directory, so the
// order does not depend on where the project is checked out.

export function generateSeed() {
	return String(randomInt(0, 2 ** 31));
}

const seededKey = (seed, kind, identity) => createHash('sha256')
	.update(`${seed}\0${kind}\0${identity}`)
	.digest('hex');

function seededOrder(items, seed, kind, identify) {
	return items
		.map(item => {
			const identity = identify(item);
			return {item, identity, key: seededKey(seed, kind, identity)};
		})
		.toSorted((a, b) => {
			if (a.key !== b.key) {
				return a.key < b.key ? -1 : 1;
			}

			if (a.identity === b.identity) {
				return 0;
			}

			return a.identity < b.identity ? -1 : 1;
		})
		.map(({item}) => item);
}

const relativePath = (projectDir, file) => {
	const relative = projectDir ? path.relative(projectDir, file) : path.basename(file);
	return relative.split(path.sep).join('/');
};

export function orderTestFiles(files, seed, projectDir) {
	return seededOrder(files, seed, 'test-file', file => relativePath(projectDir, file));
}

export function orderTests(tasks, seed, projectDir, file) {
	const relativeFile = relativePath(projectDir, file);
	return seededOrder(tasks, seed, 'test', task => `${relativeFile}\0${task.title}`);
}
