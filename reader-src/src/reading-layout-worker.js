import {buildReadingUnits} from './math-reading.js';
self.onmessage=({data:{id,input}})=>{
  try {self.postMessage({id,result:buildReadingUnits(input)})}
  catch(error){self.postMessage({id,error:error.message})}
};
