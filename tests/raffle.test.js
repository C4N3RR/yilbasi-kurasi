import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoomKeys, makeJoinCode, readJoinCode, makeResultCode, readResultCode } from '../src/transfer.js';
import { questions } from '../src/questions.js';
import { draw, key } from '../src/room.js';
const profile = name => ({name, answers: [0,1,2,3,0,1,2,3]});
test('preferences cover eight questions with four unique options each', () => {
  assert.equal(questions.length, 8);
  assert.ok(questions.every(([,q,o]) => q && new Set(o).size === 4));
});
test('fallback accepts only the intended room and organiser key', async () => {
  const id = key(), {publicKey,privateKey} = await createRoomKeys(), other = await createRoomKeys();
  const guest = {token:key(), member:profile('Deniz Çelik')};
  assert.equal(publicKey.length, 87);
  const code = await makeJoinCode(id,publicKey,guest);
  assert.deepEqual(await readJoinCode(id,privateKey,code),guest);
  await assert.rejects(readJoinCode(key(),privateKey,code));
  await assert.rejects(readJoinCode(id,other.privateKey,code));
  assert.ok(!code.includes('Deniz'));
});
test('three person draw has distinct targets, and encrypted results reopen only for the right member', async () => {
  const id = key(), ids = [key(),key(),key()];
  const members = Object.fromEntries(ids.map((x,i)=>[x, profile('Test '+i)]));
  for(let attempt=0;attempt<20;attempt++){
    const matches=draw(members);
    assert.equal(new Set(Object.values(matches)).size,3);
    assert.ok(ids.every(x=>x!==matches[x]));
  }
  const match=draw(members), recipient=members[match[ids[1]]];
  const box=await makeResultCode(id,ids[1],recipient);
  assert.deepEqual(await readResultCode(id,ids[1],box),recipient);
  await assert.rejects(readResultCode(id,ids[2],box));
  await assert.rejects(readResultCode(key(),ids[1],box));
});
