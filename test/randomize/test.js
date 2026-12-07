import test from '@ava/test';

import {fixture} from '../helpers/exec.js';

const options = {
	env: {AVA_FORCE_CI: 'not-ci'},
};

const files = ['a.js', 'b.js', 'c.js', 'd.js'];

// Tests log a monotonic timestamp when they start, so the start order can
// be reconstructed from the (title-sorted) stats.
const startOrder = (stats, key) => stats.passed
	.map(stat => ({value: stat[key], started: BigInt(stats.getLogs(stat))}))
	.toSorted((a, b) => (a.started < b.started ? -1 : 1))
	.map(({value}) => value);

const seedFrom = stdout => /Randomized test order seed: (\S+)/.exec(stdout)?.[1];

test.serial('--seed enables randomization, reports the seed, and replays the file order', async t => {
	const first = await fixture(['--concurrency=1', '--seed=42', ...files], options);
	t.is(seedFrom(first.stdout), '42');

	const firstOrder = startOrder(first.stats, 'file');
	t.notDeepEqual(firstOrder, files);

	const second = await fixture(['--concurrency=1', '--seed=42', ...files.toReversed()], options);
	t.deepEqual(startOrder(second.stats, 'file'), firstOrder);
});

test.serial('--randomize generates and reports a seed that can be replayed', async t => {
	const generated = await fixture(['--concurrency=1', '--randomize', ...files], options);
	const seed = seedFrom(generated.stdout);
	t.regex(seed, /^\d+$/);

	const replayed = await fixture(['--concurrency=1', `--seed=${seed}`, ...files], options);
	t.is(seedFrom(replayed.stdout), seed);
	t.deepEqual(startOrder(replayed.stats, 'file'), startOrder(generated.stats, 'file'));
});

test.serial('randomize can be enabled through the configuration', async t => {
	const result = await fixture(['--concurrency=1', '--config', 'randomize-config.js', ...files], options);
	t.regex(seedFrom(result.stdout), /^\d+$/);
});

test.serial('seed must not be configured', async t => {
	const result = await fixture(['--config', 'seed-config.js', 'order.js'], {...options, reject: false});
	t.is(result.exitCode, 1);
	t.true(result.stderr.includes('’seed’ must not be configured, use the --seed CLI flag instead.'), result.stderr);
});

test.serial('tests within a file start in seeded order, serial tests keep their declared order', async t => {
	const first = await fixture(['--seed=42', 'order.js'], options);
	const firstOrder = startOrder(first.stats, 'title');

	const serialOrder = firstOrder.filter(title => title.startsWith('serial'));
	t.deepEqual(serialOrder, ['serial one', 'serial two', 'serial three']);

	const concurrentOrder = firstOrder.filter(title => title.startsWith('concurrent'));
	t.notDeepEqual(concurrentOrder, concurrentOrder.toSorted());

	const second = await fixture(['--seed=42', 'order.js'], options);
	t.deepEqual(startOrder(second.stats, 'title'), firstOrder);

	// Filtering keeps the relative order of the selected tests, so a single
	// file (or a subset of its tests) replays with the same seed.
	const matched = await fixture(['--seed=42', '--match=concurrent *', 'order.js'], options);
	t.deepEqual(startOrder(matched.stats, 'title'), concurrentOrder);
});

test.serial('--serial still executes serially, in seeded order', async t => {
	const first = await fixture(['--serial', '--seed=42', 'order.js'], options);
	const second = await fixture(['--serial', '--seed=42', 'order.js'], options);
	t.deepEqual(startOrder(second.stats, 'title'), startOrder(first.stats, 'title'));
	t.deepEqual(
		startOrder(first.stats, 'title').filter(title => title.startsWith('serial')),
		['serial one', 'serial two', 'serial three'],
	);
});

test.serial('the TAP reporter reports the seed', async t => {
	const result = await fixture(['--tap', '--seed=42', 'order.js'], options);
	t.true(/^TAP version 13\r?\n/.test(result.stdout));
	t.regex(result.stdout, /^# Randomized test order seed: 42$/m);
});

test.serial('files are assigned to shards before their order is randomized', async t => {
	const shardOptions = index => ({
		env: {
			AVA_FORCE_CI: 'ci',
			CIRCLE_NODE_INDEX: String(index),
			CIRCLE_NODE_TOTAL: '2',
		},
	});

	const shardFiles = async (index, args) => {
		const result = await fixture(['--concurrency=1', ...args, ...files], shardOptions(index));
		return startOrder(result.stats, 'file');
	};

	for (const index of [0, 1]) {
		const unrandomized = await shardFiles(index, []); // eslint-disable-line no-await-in-loop
		for (const seed of ['42', '7']) {
			const randomized = await shardFiles(index, [`--seed=${seed}`]); // eslint-disable-line no-await-in-loop
			// The seed may change the order within the shard, but never
			// which files are assigned to it.
			t.deepEqual(randomized.toSorted(), unrandomized.toSorted());
		}
	}
});
