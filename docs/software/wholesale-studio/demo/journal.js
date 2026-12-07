/* Local-only reversible workspace changes. No network or AI integration. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.StudioJournal=api;})(globalThis,()=>{
'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
const start=state=>({format:2,state:clone(state),past:[],future:[]});
function commit(j,next,label){if(JSON.stringify(j.state)===JSON.stringify(next))return j;return {format:2,state:clone(next),past:[...j.past,{label:String(label).slice(0,160),at:new Date().toISOString(),state:clone(j.state)}].slice(-20),future:[]};}
function undo(j){if(!j.past.length)return j;const x=j.past.at(-1);return {format:2,state:clone(x.state),past:j.past.slice(0,-1),future:[...j.future,{label:x.label,at:x.at,state:clone(j.state)}].slice(-20)};}
function redo(j){if(!j.future.length)return j;const x=j.future.at(-1);return {format:2,state:clone(x.state),past:[...j.past,{label:x.label,at:x.at,state:clone(j.state)}].slice(-20),future:j.future.slice(0,-1)};}
function read(raw,validate){if(raw?.format!==2)return start(validate(raw));const check=xs=>{if(!Array.isArray(xs)||xs.length>20)throw Error('Invalid recovery history');return xs.map(x=>({label:String(x.label).slice(0,160),at:String(x.at),state:validate(x.state)}));};return {format:2,state:validate(raw.state),past:check(raw.past),future:check(raw.future)};}
return {start,commit,undo,redo,read};});
