(function(root){'use strict';
const SCALE=1000000n;
function parseUnits(value){
 const raw=String(value).trim();if(!/^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/.test(raw))throw Error('Use a positive decimal with at most six fractional digits');
 const [whole,fraction='']=raw.split('.');const out=BigInt(whole)*SCALE+BigInt((fraction+'000000').slice(0,6));
 if(out<=0n)throw Error('Amount must be greater than zero');return out;
}
function formatUnits(v){
 const whole=v/SCALE,frac=String(v%SCALE).padStart(6,'0').replace(/0+$/,'');return whole.toString()+(frac?'.'+frac:'');
}
function minOutputFromSlippage(outputUnits,slippageBps){
 const bps=Number(slippageBps);
 if(!Number.isInteger(bps)||bps<0||bps>5000)throw Error('Slippage must be between 0 and 50%');
 if(typeof outputUnits!=='bigint'||outputUnits<=0n)throw Error('Output must be a positive integer');
 return outputUnits*BigInt(10000-bps)/10000n;
}
function priceImpactBps(inputReserve,outputReserve,grossInput){
 const x=parseUnits(inputReserve),y=parseUnits(outputReserve),g=parseUnits(grossInput);
 const fee=(30n*g+9999n)/10000n;
 if(g<=fee)throw Error('Input is too small after fee');
 const effective=g-fee, out=y*effective/(x+effective);
 if(out===0n)throw Error('Trade produces no output');
 const spot=y*effective/x;
 if(spot===0n)return 0;
 const deviation=(spot-out)*10000n/spot;
 return Number(deviation>10000n?10000n:deviation);
}
function quote(inputReserve,outputReserve,grossInput){
 const x=parseUnits(inputReserve),y=parseUnits(outputReserve),g=parseUnits(grossInput);
 const fee=(30n*g+9999n)/10000n;
 if(fee>=g)throw Error('Trade amount is too small after the DEX fee');
 const effective=g-fee;const amountOut=y*effective/(x+effective);
 if(amountOut<=0n||amountOut>=y)throw Error('Trade produces no valid output');
 return {output:formatUnits(amountOut),fee:formatUnits(fee),effective:formatUnits(effective),outputUnits:amountOut,feeUnits:fee};
}

const DEFAULT_TTL_MS=30000;
function buildQuote(opts){
 const {assetId,inputReserve,outputReserve,amount,slippageBps,reserveSource='manual',reserveHeight=null,observedAt=Date.now(),ttlMs=DEFAULT_TTL_MS}=opts||{};
 if(typeof assetId!=='string'||!/^[A-Za-z0-9:_\-.]{8,140}$/.test(assetId.trim()))throw Error('An exact native asset ID is required (a ticker is not enough)');
 if(!Number.isInteger(ttlMs)||ttlMs<1000||ttlMs>300000)throw Error('Quote lifetime must be 1-300 seconds');
 const q=quote(inputReserve,outputReserve,amount);
 const minOutputUnits=minOutputFromSlippage(q.outputUnits,slippageBps);
 return Object.freeze({assetId:assetId.trim(),output:q.output,fee:q.fee,effective:q.effective,outputUnits:q.outputUnits,feeUnits:q.feeUnits,minOutputUnits,minOutput:formatUnits(minOutputUnits),priceImpactBps:priceImpactBps(inputReserve,outputReserve,amount),slippageBps:Number(slippageBps),reserveSource,reserveHeight,observedAt,expiresAt:observedAt+ttlMs});
}
function assertExecutable(q,{now=Date.now(),currentReserveHeight=null}={}){
 if(!q||typeof q!=='object')throw Error('No quote');
 if(q.reserveSource!=='node-verified')throw Error('Reserves are not from a verified node; quote is informational only');
 if(!Number.isInteger(q.reserveHeight))throw Error('Quote has no reserve height');
 if(now>=q.expiresAt)throw Error('Quote expired; recalculate with fresh reserves');
 if(currentReserveHeight!==q.reserveHeight)throw Error('Pool state changed since the quote; recalculate');
 return true;
}
const api={parseUnits,formatUnits,quote,minOutputFromSlippage,priceImpactBps,buildQuote,assertExecutable};if(typeof module==='object'&&module.exports)module.exports=api;root.NativeSwapMath=api;
})(typeof globalThis!=='undefined'?globalThis:this);
