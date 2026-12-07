import process from 'node:process';

import test from 'ava';

test('b', t => {
	t.log(String(process.hrtime.bigint()));
	t.pass();
});
