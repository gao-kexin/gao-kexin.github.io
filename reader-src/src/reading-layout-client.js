import {buildReadingUnits} from './math-reading.js';
let worker,sequence=0,unavailable=false;
const pending=new Map();
export function readingUnits(input){
  if(typeof Worker==='undefined'||unavailable)return Promise.resolve(buildReadingUnits(input));
  const {width,height,scale,userUnit,transform}=input.viewport;
  const transferable={...input,viewport:{width,height,scale,userUnit,transform}};
  return new Promise((resolve,reject)=>{
    try{
      if(!worker){
        worker=new Worker(new URL('./reading-layout-worker.js',import.meta.url),{type:'module'});
        worker.onmessage=({data})=>{const job=pending.get(data.id);if(!job)return;pending.delete(data.id);data.error?job.reject(new Error(data.error)):job.resolve(data.result)};
        worker.onerror=()=>{unavailable=true;worker?.terminate();worker=null;for(const job of pending.values())job.reject(new Error('Reading layout worker unavailable'));pending.clear()};
      }
      const id=++sequence;pending.set(id,{resolve,reject});
      try{worker.postMessage({id,input:transferable})}catch(error){pending.delete(id);reject(error)}
    }catch(error){unavailable=true;reject(error)}
  }).catch(()=>buildReadingUnits(input));
}
