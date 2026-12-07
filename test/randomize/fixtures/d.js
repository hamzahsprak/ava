import process from 'node:process';

import test from 'ava';

test('d', t => {
	t.log(String(process.hrtime.bigint()));
	t.pass();
});
