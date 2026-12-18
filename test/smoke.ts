import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import install from '../index';

export default function check(pi) {
	if (!process.env.PI_CODING_AGENT_DIR?.endsWith('/agent') || join(process.cwd(), '../agent') !== process.env.PI_CODING_AGENT_DIR) throw Error('Run smoke.sh in isolation');
	install(pi);
	pi.on('session_start', async (_, ctx) => {
		const tool = pi.extension.tools.get('history_lookup').definition;
		const timestamp = new Date(2024, 1, 29, 12).toISOString();
		for (const [cwd, id, value] of [[ctx.cwd, crypto.randomUUID(), 'expected'], [ctx.cwd + '-other', crypto.randomUUID(), 'other-project'], [ctx.cwd, ctx.sessionManager.getSessionId(), 'self']]) {
			const dir = pi.pi.SessionManager.getDefaultSessionDir(cwd);
			mkdirSync(dir, {recursive: true});
			const records = [
				{type:'session', version:3, id, cwd, timestamp},
				{type:'message', id:'a', parentId:null, timestamp, message:{role:'user', content:'batch[3]?', timestamp:Date.parse(timestamp)}},
				{type:'message', id:'b', parentId:'a', timestamp, message:{role:'assistant', content:[{type:'thinking', thinking:'private-thought'}, {type:'text',text:`${value} password=must-not-leak`}],timestamp:Date.parse(timestamp)}},
				{type:'message', id:'c', parentId:'b', timestamp, message:{role:'assistant', content:[{type:'text',text:'更正：实际是超时'}],timestamp:Date.parse(timestamp)}},
				{type:'message', id:'d', parentId:'c', timestamp, message:{role:'assistant', content:[{type:'text',text:`已确认：导出报表失败的根因是磁盘空间不足。${value}。`}],timestamp:Date.parse(timestamp)}},
				{type:'message', id:'e', parentId:'d', timestamp, message:{role:'assistant', content:[{type:'text',text:'尾帧：裁剪起点提前。流式预览：按段展示。开白预热：异步入库。'}],timestamp:Date.parse(timestamp)}},
			];
			await Bun.write(join(dir, `${timestamp.replace(/[:.]/g, '-')}_${id}.jsonl`), records.map(r=>JSON.stringify(r)).join('\n')+'\n');
		}
		const args = {query:'batch', terms:['batch[3]'], date:'2024-02-29'};
		const run = date => tool.execute('check',tool.parameters.parse({...args,date}),undefined,undefined,ctx);
		const res = await run(args.date);
		assert.equal(res.details.semantic,'rejected');
		assert.match(res.content[0].text,/expected \[REDACTED\]/);
		assert.match(res.content[0].text,/更正：实际是超时/);
		assert.doesNotMatch(res.content[0].text,/other-project|self|private-thought|must-not-leak/);
		assert.doesNotMatch((await run('2024-03-01')).content[0].text,/expected/);
		assert.match((await run('')).content[0].text,/expected/);
		await assert.rejects(run('2024-02-30'), /Invalid date/);
		await assert.rejects(tool.execute('check',{...args,query:'上次批次失败',date:'2024-02-30'},undefined,undefined,ctx), /无效日期/);
		assert.match(res.content[0].text,/Transcript excerpts/);
		assert.throws(()=>tool.parameters.parse({...args,terms:[' ']}));
		const context = pi.extension.handlers.get('context')[0];
		const ask = content => context({messages:[{role:'user',content,timestamp:Date.now()}]},ctx);
		const first = await ask('2024-02-29 那次 batch[3] 到底是什么问题？');
		assert.match(first.messages[0].content,/更正：实际是超时/);
		assert.doesNotMatch(first.messages[0].content,/other-project|self|private-thought|must-not-leak/);
		assert.equal(await ask('2024-03-01 那次 batch[3] 是什么问题？'),undefined);
		assert.equal(await ask('现在帮我修复之前的 batch[3] 问题好吗？'),undefined);
		assert.equal(await ask('batch[3] 是什么意思？'),undefined);
		for (const term of ['尾帧','流式预览','开白预热']) {
			const result = await ask(`前阵子${term}咋弄的来着`);
			assert.ok(result.messages[0].content.includes(term));
		}
		assert.match((await ask('Why did batch[3] fail?')).messages[0].content,/Project history.*\n.*expected/);
		assert.match((await ask('What caused batch[3] to fail on 2024-02-29?')).messages[0].content,/更正：实际是超时/);
		for (const q of ['What is batch[3]?', 'Is batch[3] working now after yesterday?', 'Why did batch[3] fail? Please fix it.', 'Can you rerun batch[3] from last week?']) {
			assert.equal(await ask(q), undefined);
		}
		const input = pi.extension.handlers.get('input')[0];
		const question = '2024-02-29 那次 batch[3] 到底是什么问题？';
		const route = (text, images = []) => input({source:'interactive', text, images}, ctx);
		for (const text of ['/hist ' + question, 'batch[3] 是什么意思？', '之前 batch[3] 失败，现在正常吗？',
			'之前的 batch[3] 为什么失败？顺便修一下', '帮我修复之前 batch[3] 的问题好吗？', question + '\n请部署']) {
			assert.equal(await route(text), undefined);
		}
		assert.equal(await route(question, [{}]), undefined);
		assert.equal((await route('那后来怎么处理的？'))?.handled,true);
		assert.equal((await route('How did we fix it?'))?.handled,true);
		assert.equal(await route('2024-03-01 那次 batch[3] 到底是什么问题？'), undefined);
		assert.equal((await route('之前导出报表失败的原因是什么？'))?.handled,true);
		console.error('history-check: passed');
	});
}
