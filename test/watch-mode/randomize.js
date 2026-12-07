import {test, withFixture} from './helpers/watch.js';

const seedFrom = stdout => /Randomized test order seed: (\S+)/.exec(stdout)?.[1];

test('randomize generates one seed for the watcher and reuses it on reruns', withFixture('randomize'), async (t, fixture) => {
	await fixture.watch({
		async 1(result) {
			const seed = seedFrom(result.stdout);
			t.regex(seed, /^\d+$/);
			result.process.stdin.write('r\n');
			return seed;
		},

		async 2(result, seed) {
			t.is(seedFrom(result.stdout), seed);
			this.done();
		},
	}, ['--randomize']);
});
