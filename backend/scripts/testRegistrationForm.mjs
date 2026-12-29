// Executes the actual page handler with DOM/transport stubs; not a browser render test.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const handlers = {}; const button = { disabled: false };
const values = { fullName: 'Form Test', email: 'form@example.test', password: 'Registration-Test-123!', confirmPassword: 'wrong', telephone: '' };
const form = { elements: Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{value,focus(){}}])), addEventListener: (name, fn)=>handlers[name]=fn, querySelector:()=>button };
const root = { querySelector:()=>form }; const feedback = { textContent:'', dataset:{}, scrollIntoView(){} };
let calls = 0, redirect, fail = false, timer, duration;
const api = { async post(endpoint, data) { calls++; assert.equal(endpoint,'/account/register'); assert.equal(data.email,values.email); if(fail) throw Error(fail); } };
const source = fs.readFileSync(new URL('../../frontend/assets/js/pages/account.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'');
vm.runInNewContext(source,{ api,esc:v=>v,document:{getElementById:id=>id==='accountContent'?root:feedback,body:{dataset:{accountPage:'inscription'}}},location:{assign:url=>redirect=url,search:''},URLSearchParams,TextEncoder,setTimeout:(fn,ms)=>{timer=fn;duration=ms;},FormData:class{constructor(){return Object.entries(form.elements).map(([key,input])=>[key,input.value]);}} });
const submit = ()=>form.onsubmit({preventDefault(){},target:form});
await submit(); assert.equal(calls,0); assert.match(feedback.textContent,/ne correspondent pas/);
form.elements.confirmPassword.value=form.elements.password.value;
for (const message of ['Cette adresse est deja utilisee.', 'Telephone marocain invalide.', 'Impossible de joindre le serveur.']) {
  fail=message; await submit(); assert.equal(feedback.textContent,message); assert.equal(feedback.dataset.state,'error'); assert.equal(redirect,undefined); assert.equal(timer,undefined); assert.equal(button.disabled,false);
}
handlers.invalid({preventDefault(){},target:{closest:()=>({firstChild:{textContent:'Adresse email'}}),validity:{valueMissing:true}}});assert.match(feedback.textContent,/obligatoire/);assert.equal(redirect,undefined);
fail=false;
const success=submit(); await new Promise(resolve => setImmediate(resolve));
assert.equal(feedback.textContent,'Compte créé avec succès. Vous pouvez maintenant vous connecter.');
assert.equal(feedback.dataset.state,'success'); assert.equal(duration,2000); assert.equal(redirect,undefined);assert.equal(button.disabled,true);
const before=calls;await submit();assert.equal(calls,before,'No duplicate request during confirmation');
timer();await success;assert.equal(redirect,'connexion.html?created=1');assert.equal(button.disabled,false);
console.log('PASS: inline success before 2000ms redirect; duplicate submission blocked; duplicate email/server/phone errors and invalid form do not redirect');
