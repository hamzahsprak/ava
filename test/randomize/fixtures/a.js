import process from 'node:process';

import test from 'ava';

test('a', t => {
	t.log(String(process.hrtime.bigint()));
	t.pass();
});
