import process from 'node:process';

import test from 'ava';

const declare = title => {
	test(title, t => {
		t.log(String(process.hrtime.bigint()));
		t.pass();
	});
};

const declareSerial = title => {
	test.serial(title, t => {
		t.log(String(process.hrtime.bigint()));
		t.pass();
	});
};

declare('concurrent 1');
declareSerial('serial one');
declare('concurrent 2');
declare('concurrent 3');
declareSerial('serial two');
declare('concurrent 4');
declare('concurrent 5');
declare('concurrent 6');
declareSerial('serial three');
declare('concurrent 7');
declare('concurrent 8');
